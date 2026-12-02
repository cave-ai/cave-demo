import { Effect, FileSystem, Path, Schedule, Schema } from "effect";
import { mcpSession, publicApi } from "./cave.client.ts";
import { fillArgs, placeholdersIn, savedValues, secretEnvRef } from "./agents.util.ts";
import type {
  AgentCallStepSchema,
  AgentDraftStepSchema,
  AgentSayStepSchema,
  DemoSpec,
  SayStepSchema,
  SeedState,
} from "./demo.schema.ts";
import { docCommentChannelId, draftMessageId, replaceSection } from "./seed.util.ts";

type SayStep = typeof SayStepSchema.Type;
type AgentSayStep = typeof AgentSayStepSchema.Type;
type AgentDraftStep = typeof AgentDraftStepSchema.Type;
type AgentCallStep = typeof AgentCallStepSchema.Type;

/** What scripted steps need: the spec, its folder, and the seed's tokens and doc. */
export interface Scene {
  readonly dir: string;
  /** Results `agent-call` steps saved, as `saved.<name>.<field>` values for later steps. */
  readonly saved: Map<string, string>;
  readonly spec: DemoSpec;
  readonly state: SeedState;
}

const castOf = ({ key, scene }: { readonly key: string; readonly scene: Scene }) =>
  Effect.gen(function* castOfEffect() {
    const cast = scene.spec.cast[key];
    const token = scene.state.tokens[key];
    if (cast === undefined || token === undefined) {
      return yield* Effect.fail(
        new Error(`"${key}" isn't in the cast, or the seed has no token for them.`)
      );
    }
    return { cast, token };
  });

const ownerToken = (scene: Scene) => {
  const owner = Object.entries(scene.spec.cast).find(([, cast]) => cast.kind === "owner")?.[0];
  return owner === undefined ? undefined : scene.state.tokens[owner];
};

const docIdOf = (scene: Scene) =>
  scene.state.docId === undefined
    ? Effect.fail(new Error("No doc yet; run `demo reset` first."))
    : Effect.succeed(scene.state.docId);

/** The open draft a cast member wrote on the demo doc, if any. */
const draftBy = ({ key, scene }: { readonly key: string; readonly scene: Scene }) =>
  Effect.gen(function* draftByEffect() {
    const docId = yield* docIdOf(scene);
    const { cast } = yield* castOf({ key, scene });
    const api = yield* publicApi({ apiUrl: scene.state.apiUrl, token: ownerToken(scene) ?? "" });
    const { drafts } = yield* api.docs.listDrafts({ params: { docId } });
    return drafts.find((draft) => draft.author.name === cast.name && draft.state !== "editing");
  });

/** Waits (polling each second, up to two minutes) until a cast member's draft exists. */
export const waitForDraftBy = ({ key, scene }: { readonly key: string; readonly scene: Scene }) =>
  draftBy({ key, scene }).pipe(
    Effect.flatMap((draft) =>
      draft === undefined
        ? Effect.fail(new Error(`No draft from ${key} yet.`))
        : Effect.succeed(draft)
    ),
    Effect.retry({ schedule: Schedule.spaced("1 second"), times: 120 })
  );

const mcpFor = ({ key, scene }: { readonly key: string; readonly scene: Scene }) =>
  castOf({ key, scene }).pipe(
    Effect.flatMap(({ cast, token }) =>
      mcpSession({ apiUrl: scene.state.apiUrl, clientName: cast.mcpClient ?? cast.name, token })
    )
  );

/** A person posts in the demo channel from the app. */
export const say = ({ scene, step }: { readonly scene: Scene; readonly step: SayStep }) =>
  Effect.gen(function* sayEffect() {
    const { token } = yield* castOf({ key: step.as, scene });
    const api = yield* publicApi({ apiUrl: scene.state.apiUrl, token });
    yield* api.chat.sendMessage({
      params: { channelId: scene.state.channelId },
      payload: { content: step.text, source: "app" },
    });
  });

/**
 * A bot posts through MCP, so the message carries its client's badge: in the
 * demo channel, or in the thread under another cast member's draft.
 */
export const agentSay = ({ scene, step }: { readonly scene: Scene; readonly step: AgentSayStep }) =>
  Effect.gen(function* agentSayEffect() {
    const mcp = yield* mcpFor({ key: step.as, scene });
    if (step.inDraftThreadOf === undefined) {
      yield* mcp.callTool("cave_send_message", {
        channelId: scene.state.channelId,
        content: step.text,
      });
      return;
    }
    const draft = yield* waitForDraftBy({ key: step.inDraftThreadOf, scene });
    const docId = yield* docIdOf(scene);
    yield* mcp.callTool("cave_send_message", {
      channelId: docCommentChannelId({ docId }),
      content: step.text,
      threadParentMessageId: draftMessageId({ draftId: draft.id }),
    });
  });

/** The doc as the draft should have it: a content file, or a section rewritten in the current doc. */
const draftContent = ({ scene, step }: { readonly scene: Scene; readonly step: AgentDraftStep }) =>
  Effect.gen(function* draftContentEffect() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    if (step.content !== undefined) {
      return yield* fs.readFileString(path.resolve(scene.dir, step.content));
    }
    const docId = yield* docIdOf(scene);
    const api = yield* publicApi({ apiUrl: scene.state.apiUrl, token: ownerToken(scene) ?? "" });
    const { content } = yield* api.docs.getContent({ params: { docId } });
    if (step.replaceText !== undefined) {
      return content.includes(step.replaceText.find)
        ? content.replace(step.replaceText.find, step.replaceText.with)
        : yield* Effect.fail(new Error(`The doc has no "${step.replaceText.find}" to replace.`));
    }
    if (step.replaceSection === undefined) {
      return yield* Effect.fail(
        new Error(`Draft "${step.title}" needs content, replaceText or replaceSection.`)
      );
    }
    const section = step.replaceSection;
    const replacement = yield* fs.readFileString(path.resolve(scene.dir, section.with));
    const revised = replaceSection({
      content,
      from: section.from,
      to: section.to,
      with: replacement,
    });
    return (
      revised ??
      (yield* Effect.fail(new Error(`The doc has no "${section.from}" section to revise.`)))
    );
  });

const DocCommentsSchema = Schema.Struct({
  comments: Schema.Array(
    Schema.Struct({ body: Schema.String, id: Schema.String, resolved: Schema.Boolean })
  ),
});

/** The newest open doc comment containing this text, waiting up to a minute for it to be posted. */
const openCommentWith = ({
  docId,
  mcp,
  text,
}: {
  readonly docId: string;
  readonly mcp: Effect.Success<ReturnType<typeof mcpSession>>;
  readonly text: string;
}) =>
  mcp.callTool("cave_list_doc_comments", { docId }).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(DocCommentsSchema)),
    Effect.flatMap(({ comments }) => {
      const comment = comments.findLast((each) => !each.resolved && each.body.includes(text));
      return comment === undefined
        ? Effect.fail(new Error(`No open comment says "${text}".`))
        : Effect.succeed(comment.id);
    }),
    Effect.retry({ schedule: Schedule.spaced("1 second"), times: 60 })
  );

const SecretProjectsSchema = Schema.Struct({
  data: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
});

/** A secret environment's id from its project and environment names. */
const secretEnvironmentId = ({
  environment,
  mcp,
  project,
}: {
  readonly environment: string;
  readonly mcp: Effect.Success<ReturnType<typeof mcpSession>>;
  readonly project: string;
}) =>
  Effect.gen(function* secretEnvironmentIdEffect() {
    const projects = yield* mcp
      .callTool("cave_list_secret_projects", {})
      .pipe(Effect.flatMap(Schema.decodeUnknownEffect(SecretProjectsSchema)));
    const projectId = projects.data.find((each) => each.name === project)?.id;
    if (projectId === undefined) {
      return yield* Effect.fail(new Error(`No secret project named "${project}".`));
    }
    const environments = yield* mcp
      .callTool("cave_list_secret_environments", { projectId })
      .pipe(Effect.flatMap(Schema.decodeUnknownEffect(SecretProjectsSchema)));
    const environmentId = environments.data.find((each) => each.name === environment)?.id;
    return (
      environmentId ??
      (yield* Effect.fail(new Error(`"${project}" has no "${environment}" environment.`)))
    );
  }).pipe(Effect.retry({ schedule: Schedule.spaced("1 second"), times: 30 }));

/**
 * A bot calls any Cave MCP tool. Placeholders in its arguments are filled
 * first (see `AgentCallStepSchema`), and `save` keeps the result for later steps.
 */
export const agentCall = ({ scene, step }: { readonly scene: Scene; readonly step: AgentCallStep }) =>
  Effect.gen(function* agentCallEffect() {
    if (step.delayMs !== undefined) {
      yield* Effect.sleep(`${step.delayMs} millis`);
    }
    const mcp = yield* mcpFor({ key: step.as, scene });
    const values: Record<string, string> = {
      channel: scene.state.channelId,
      doc: scene.state.docId ?? "",
      tribe: scene.state.tribeSlug,
      ...Object.fromEntries(scene.saved),
    };
    for (const name of placeholdersIn({ args: step.args })) {
      const ref = secretEnvRef({ name });
      if (ref !== undefined) {
        values[name] = yield* secretEnvironmentId({ ...ref, mcp });
      }
    }
    const args = fillArgs({ args: step.args, values }) as Record<string, unknown>;
    const result = yield* mcp.callTool(step.tool, args);
    if (step.save !== undefined) {
      for (const [key, value] of Object.entries(savedValues({ name: step.save, result }))) {
        scene.saved.set(key, value);
      }
    }
  });

/**
 * A bot proposes (or revises) a draft through MCP. `after` waits for another
 * cast member's draft first, so drafts list in the order the story needs.
 */
export const agentDraft = ({
  scene,
  step,
}: {
  readonly scene: Scene;
  readonly step: AgentDraftStep;
}) =>
  Effect.gen(function* agentDraftEffect() {
    if (step.after !== undefined) {
      yield* waitForDraftBy({ key: step.after, scene });
    }
    const docId = yield* docIdOf(scene);
    const content = yield* draftContent({ scene, step });
    const existing = step.revise === true ? yield* draftBy({ key: step.as, scene }) : undefined;
    const mcp = yield* mcpFor({ key: step.as, scene });
    const commentId =
      step.answers === undefined
        ? undefined
        : yield* openCommentWith({ docId, mcp, text: step.answers });
    yield* mcp.callTool("cave_propose_doc_draft", {
      content,
      docId,
      title: step.title,
      ...(commentId === undefined ? {} : { commentId }),
      ...(step.note === undefined ? {} : { note: step.note }),
      ...(existing === undefined ? {} : { draftId: existing.id }),
    });
  });
