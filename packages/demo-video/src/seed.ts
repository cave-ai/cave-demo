import { SQL } from "bun";
import { Console, Effect, FileSystem, Path, Schema } from "effect";
import type { Browser } from "./browser.ts";
import { publicApi } from "./cave.client.ts";
import type { CastMember, DemoSpec } from "./demo.schema.ts";
import { SeedStateSchema } from "./demo.schema.ts";
import { demoApiKey, demoEmail, demoRowIds, isLocalUrl, sha256Hex } from "./seed.util.ts";

/** A connection to the local Cave database (Bun's built-in Postgres client). */
type Database = InstanceType<typeof SQL>;

const connect = (databaseUrl: string) =>
  Effect.acquireRelease(
    Effect.sync(() => new SQL(databaseUrl)),
    (database) => Effect.promise(async () => database.close())
  );

/** Where the seed reaches the local stack. */
export interface SeedConfig {
  /** Base URL the bots' avatars are served from; `<provider>.svg` is appended. */
  readonly avatarBase: string;
  /** API as the seed and recorder call it (e.g. http://127.0.0.1:3101). */
  readonly apiUrl: string;
  /** API as the signed-in browser calls it (shares the app's session cookie). */
  readonly browserApiUrl: string;
  readonly databaseUrl: string;
}

const db = <A>(label: string, run: () => Promise<A>) =>
  Effect.tryPromise({ catch: (cause) => new Error(`Seed: ${label} failed.`, { cause }), try: run });

const SessionSchema = Schema.Struct({
  session: Schema.Struct({ activeOrganizationId: Schema.String }),
  user: Schema.Struct({ id: Schema.String }),
});

const BotTokenSchema = Schema.Struct({
  alias: Schema.NullOr(Schema.String),
  name: Schema.String,
  token: Schema.String,
});

const BotTokensSchema = Schema.Struct({ botTokens: Schema.Array(BotTokenSchema) });

const FetchResultSchema = Schema.Struct({
  json: Schema.Unknown,
  ok: Schema.Boolean,
  status: Schema.Number,
});

/** Runs `fetch` in the signed-in browser (bot tokens are managed with the owner's session). */
const browserFetch = ({
  body,
  browser,
  method = "GET",
  url,
}: {
  readonly body?: unknown;
  readonly browser: Browser;
  readonly method?: string;
  readonly url: string;
}) =>
  browser
    .evaluate(
      `fetch(${JSON.stringify(url)}, { method: ${JSON.stringify(method)}, credentials: "include", headers: { "content-type": "application/json" }${body === undefined ? "" : `, body: ${JSON.stringify(JSON.stringify(body))}`} }).then(async (r) => ({ ok: r.ok, status: r.status, json: await r.json().catch(() => null) }))`
    )
    .pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(FetchResultSchema)),
      Effect.flatMap((response) =>
        response.ok
          ? Effect.succeed(response.json)
          : Effect.fail(
              new Error(
                `${method} ${url} answered ${response.status}: ${JSON.stringify(response.json)}`
              )
            )
      )
    );

/** The owner, from the browser's session: who they are and their active tribe. */
const ownerFromBrowser = ({
  browser,
  config,
}: {
  readonly browser: Browser;
  readonly config: SeedConfig;
}) =>
  browserFetch({ browser, url: `${config.browserApiUrl}/api/auth/get-session` }).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(SessionSchema)),
    Effect.mapError(
      (cause) =>
        new Error(
          `Seed: the "${browser.session}" browser isn't signed in to Cave (${cause.message}).`
        )
    ),
    Effect.map(({ session, user: owner }) => ({
      tribeId: session.activeOrganizationId,
      userId: owner.id,
    }))
  );

/** A fixed API key for a person in the tribe, stored hashed like a real one. */
const upsertApiKey = ({
  database,
  key,
  tribeId,
  userId,
}: {
  readonly database: Database;
  readonly key: string;
  readonly tribeId: string;
  readonly userId: string;
}) =>
  Effect.gen(function* upsertApiKeyEffect() {
    const token = demoApiKey({ key });
    const keyHash = yield* Effect.promise(async () => sha256Hex({ value: token }));
    const { apiKey } = demoRowIds({ key });
    yield* db(`API key for ${key}`, async () =>
      database`insert into api_keys (id, tribe_id, created_by, name, key_hash, key_prefix)
        values (${apiKey}, ${tribeId}, ${userId}, 'demo', ${keyHash}, 'cave_sk_demo')
        on conflict (id) do update set created_by = excluded.created_by, key_hash = excluded.key_hash, tribe_id = excluded.tribe_id`
    );
    return token;
  });

/** A teammate: a user, a membership with the tribe's default access, and an API key. */
const upsertTeammate = ({
  cast,
  database,
  key,
  tribeId,
}: {
  readonly cast: CastMember;
  readonly database: Database;
  readonly key: string;
  readonly tribeId: string;
}) =>
  Effect.gen(function* upsertTeammateEffect() {
    const ids = demoRowIds({ key });
    const profiles: readonly { readonly id: string }[] = yield* db("default access profile", async () =>
      database`select id from access_profiles where tribe_id = ${tribeId} and is_default = true limit 1`
    );
    const profileId = profiles[0]?.id ?? null;
    yield* db(`user ${key}`, async () =>
      database`insert into "user" (id, name, email, email_verified)
        values (${ids.user}, ${cast.name}, ${demoEmail({ key })}, true)
        on conflict (id) do update set name = excluded.name`
    );
    yield* db(`membership for ${key}`, async () =>
      database`insert into member (id, tribe_id, role, access_profile_id, user_id)
        values (${ids.member}, ${tribeId}, 'member', ${profileId}, ${ids.user})
        on conflict (id) do update set access_profile_id = excluded.access_profile_id, tribe_id = excluded.tribe_id`
    );
    return yield* upsertApiKey({ database, key, tribeId, userId: ids.user });
  });

/** A bot named for its provider, with that provider's logo as its avatar. */
const ensureBot = ({
  browser,
  cast,
  config,
  key,
}: {
  readonly browser: Browser;
  readonly cast: CastMember;
  readonly config: SeedConfig;
  readonly key: string;
}) =>
  Effect.gen(function* ensureBotEffect() {
    const listUrl = `${config.browserApiUrl}/api/auth/bot-tokens`;
    const list = () =>
      browserFetch({ browser, url: listUrl }).pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(BotTokensSchema))
      );
    const findBot = ({ botTokens }: typeof BotTokensSchema.Type) =>
      botTokens.find((bot) => bot.alias === key || bot.name === cast.name);
    let bot = findBot(yield* list());
    if (bot === undefined) {
      yield* browserFetch({
        body: { alias: key, name: cast.name },
        browser,
        method: "POST",
        url: listUrl,
      });
      bot = findBot(yield* list());
    }
    if (bot === undefined) {
      return yield* Effect.fail(new Error(`Seed: couldn't create the ${cast.name} bot.`));
    }
    if (cast.provider !== undefined) {
      yield* browserFetch({
        body: { avatar: `${config.avatarBase}/${cast.provider}.svg` },
        browser,
        method: "PATCH",
        url: `${listUrl}/${encodeURIComponent(bot.name)}/avatar`,
      });
    }
    return bot.token;
  });

/** The demo's channel (created by the owner if missing), with the whole cast in it. */
const ensureChannel = ({
  apiUrl,
  name,
  tokens,
}: {
  readonly apiUrl: string;
  readonly name: string;
  readonly tokens: Readonly<Record<string, string>>;
}) =>
  Effect.gen(function* ensureChannelEffect() {
    const [ownerToken] = Object.values(tokens);
    if (ownerToken === undefined) {
      return yield* Effect.fail(new Error("Seed: the cast has no owner."));
    }
    const owner = yield* publicApi({ apiUrl, token: ownerToken });
    const { data: existing } = yield* owner.chat.listChannels({ query: { limit: 200 } });
    const found = existing.find((channel) => channel.name === name);
    const channelId =
      found?.id ?? (yield* owner.chat.createChannel({ payload: { name, type: "user-public" } })).id;
    yield* Effect.forEach(Object.values(tokens), (token) =>
      publicApi({ apiUrl, token }).pipe(
        Effect.flatMap((client) => client.chat.joinChannel({ params: { channelId } }))
      )
    );
    return channelId;
  });

const kindOrder = { bot: 2, member: 1, owner: 0 } as const;

const tokenFor = ({
  browser,
  cast,
  config,
  database,
  key,
  owner,
}: {
  readonly browser: Browser;
  readonly cast: CastMember;
  readonly config: SeedConfig;
  readonly database: Database;
  readonly key: string;
  readonly owner: { readonly tribeId: string; readonly userId: string };
}) => {
  if (cast.kind === "owner") {
    return upsertApiKey({ database, key, tribeId: owner.tribeId, userId: owner.userId });
  }
  if (cast.kind === "member") {
    return upsertTeammate({ cast, database, key, tribeId: owner.tribeId });
  }
  return ensureBot({ browser, cast, config, key });
};

/** Writes the seed state where only this machine reads it (mode 600). */
export const writeState = ({
  state,
  stateFile,
}: {
  readonly state: typeof SeedStateSchema.Type;
  readonly stateFile: string;
}) =>
  Effect.gen(function* writeStateEffect() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* fs.makeDirectory(path.dirname(stateFile), { recursive: true });
    yield* fs.writeFileString(stateFile, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  });

/**
 * Seeds everything a demo's cast needs, idempotently: the owner's API key,
 * teammates (users, memberships, keys), provider-named bots with their logos,
 * and the channel with everyone in it. Writes the tokens to `stateFile`.
 */
export const seedDemo = ({
  browser,
  config,
  spec,
  stateFile,
}: {
  readonly browser: Browser;
  readonly config: SeedConfig;
  readonly spec: DemoSpec;
  readonly stateFile: string;
}) =>
  Effect.scoped(
    Effect.gen(function* seedDemoEffect() {
    if (!isLocalUrl({ url: config.databaseUrl }) || !isLocalUrl({ url: config.apiUrl })) {
      return yield* Effect.fail(
        new Error("Seed: refusing to write to a database or API that isn't local.")
      );
    }
    const database = yield* connect(config.databaseUrl);
    const owner = yield* ownerFromBrowser({ browser, config });
    const tribes: readonly { readonly slug: string }[] = yield* db("tribe", async () =>
      database`select slug from tribe where id = ${owner.tribeId} limit 1`
    );
    const [tribeRow] = tribes;
    const tokens: Record<string, string> = {};
    for (const [key, cast] of Object.entries(spec.cast).toSorted(
      ([, a], [, b]) => kindOrder[a.kind] - kindOrder[b.kind]
    )) {
      tokens[key] = yield* tokenFor({ browser, cast, config, database, key, owner });
      yield* Console.log(`  ${cast.kind.padEnd(6)} ${cast.name}`);
    }
    const channelId = yield* ensureChannel({ apiUrl: config.apiUrl, name: spec.channel, tokens });
    const state = SeedStateSchema.make({
      apiUrl: config.apiUrl,
      channelId,
      tokens,
      tribeSlug: tribeRow?.slug ?? "cave",
    });
    yield* writeState({ state, stateFile });
    yield* Console.log(`  channel #${spec.channel} ${channelId}`);
    return state;
    })
  );

/**
 * Starts a take from a clean slate: the owner's docs deleted, the demo's
 * channel emptied, drafts, doc comment channels, tasks and secret projects
 * removed (the local stack holds only demo data), and a fresh doc
 * made from the spec. Returns the new doc's id.
 */
export const resetScene = ({
  config,
  docContent,
  spec,
  state,
}: {
  readonly config: SeedConfig;
  readonly docContent: string;
  readonly spec: DemoSpec;
  readonly state: typeof SeedStateSchema.Type;
}) =>
  Effect.scoped(
    Effect.gen(function* resetSceneEffect() {
    if (!isLocalUrl({ url: config.databaseUrl })) {
      return yield* Effect.fail(new Error("Reset: refusing to touch a database that isn't local."));
    }
    const ownerKey = Object.entries(spec.cast).find(([, cast]) => cast.kind === "owner")?.[0];
    const ownerToken = ownerKey === undefined ? undefined : state.tokens[ownerKey];
    if (ownerToken === undefined) {
      return yield* Effect.fail(new Error("Reset: no owner token; run the seed first."));
    }
    const owner = yield* publicApi({ apiUrl: state.apiUrl, token: ownerToken });
    const { docs } = yield* owner.docs.list();
    yield* Effect.forEach(docs, (doc) => owner.docs.delete({ params: { docId: doc.id } }), {
      discard: true,
    });
    const database = yield* connect(config.databaseUrl);
    yield* db("clearing the channel", async () =>
      database`delete from messages where channel_id = ${state.channelId}`
    );
    yield* db("clearing drafts", async () => database`delete from channel_drafts`);
    yield* db("clearing doc comments", () =>
      database`delete from channels where id like 'chnl_doc_%'`
    );
    yield* db("clearing tasks", async () => {
      await database`delete from channels where id like 'chnl_task_%'`;
      await database`delete from tasks`;
      await database`delete from tribe_task_counters`;
    });
    yield* db("clearing secrets", () => database`delete from secret_projects`);
    const created = yield* owner.docs.create({
      payload: { content: docContent, title: spec.doc.title },
    });
    return created.id;
    })
  );
