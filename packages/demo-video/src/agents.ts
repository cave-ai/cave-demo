import { Effect, FileSystem, Path, Schedule } from "effect";
import { mcpSession, publicApi } from "./cave.client.ts";
import type {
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

/** What scripted steps need: the spec, its folder, and the seed's tokens and doc. */
export interface Scene {
  readonly dir: string;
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
    if (step.replaceSection === undefined) {
      return yield* Effect.fail(
        new Error(`Draft "${step.title}" needs content or replaceSection.`)
      );
    }
    const docId = yield* docIdOf(scene);
    const api = yield* publicApi({ apiUrl: scene.state.apiUrl, token: ownerToken(scene) ?? "" });
    const { content } = yield* api.docs.getContent({ params: { docId } });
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
    yield* mcp.callTool("cave_propose_doc_draft", {
      content,
      docId,
      title: step.title,
      ...(step.note === undefined ? {} : { note: step.note }),
      ...(existing === undefined ? {} : { draftId: existing.id }),
    });
  });
