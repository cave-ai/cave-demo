import { Schema } from "effect";

/**
 * A demo spec: who is in the demo, the doc and channel it uses, and the takes
 * to record. Each take is an ordered list of steps. Steps can carry a pace
 * (how fast that stretch plays in the cut) and a camera hint (where the camera
 * looks). The recorder logs when each step ran and the box of the element it
 * acted on, so the camera follows the action without hand-written marks.
 */

/** How fast the stretch leading up to a step plays in the cut. */
export const PaceSchema = Schema.Literals(["slow", "normal", "fast", "skip"]);
export type Pace = typeof PaceSchema.Type;

/** A point on the 1440 × 810 app window, in CSS pixels. */
export const PointSchema = Schema.Struct({ x: Schema.Number, y: Schema.Number });

/** Where the camera looks while a step plays. */
export const CameraHintSchema = Schema.Union([
  /** The whole desktop. */
  Schema.Literal("wide"),
  /** The element the step acted on, at a zoom chosen from its size. */
  Schema.Literal("follow"),
  /** Wherever the camera already is. */
  Schema.Literal("hold"),
  /** The whole app window filling the frame: closer than wide, but nothing cut off. */
  Schema.Literal("window"),
  /** A fixed zoom, on the step's element or on a point of the 1440 × 810 app window. */
  Schema.Struct({
    at: Schema.optional(PointSchema),
    zoom: Schema.Number,
  }),
]);
export type CameraHint = typeof CameraHintSchema.Type;

/**
 * An element on the page. `css` is a selector; `text` matches a button or
 * link whose text is exactly this; `label` matches an aria-label exactly.
 * `within` limits the search to the first element matching that selector.
 */
export const TargetSchema = Schema.Struct({
  css: Schema.optional(Schema.String),
  label: Schema.optional(Schema.String),
  text: Schema.optional(Schema.String),
  within: Schema.optional(Schema.String),
});
export type Target = typeof TargetSchema.Type;

const StepBase = {
  camera: Schema.optional(CameraHintSchema),
  /** A name for this moment; the log and the scene list refer to it. */
  id: Schema.optional(Schema.String),
  pace: Schema.optional(PaceSchema),
};

/** A person posts in the demo channel through the public API. */
export const SayStepSchema = Schema.Struct({
  ...StepBase,
  as: Schema.String,
  kind: Schema.Literal("say"),
  text: Schema.String,
});

/** A bot posts through Cave's MCP endpoint, in the channel or in a draft's thread. */
export const AgentSayStepSchema = Schema.Struct({
  ...StepBase,
  as: Schema.String,
  /** Reply in the thread of this bot's open draft instead of the channel. */
  inDraftThreadOf: Schema.optional(Schema.String),
  kind: Schema.Literal("agent-say"),
  text: Schema.String,
});

/**
 * A bot proposes a draft of the doc through the MCP endpoint. `content` is a
 * markdown file for the whole doc. `replaceSection` instead swaps one
 * section of the doc as it is now, which a revision needs because revising
 * rebases the draft onto the current doc.
 */
export const AgentDraftStepSchema = Schema.Struct({
  ...StepBase,
  /** Wait until this bot's draft exists first, so drafts list in story order. */
  after: Schema.optional(Schema.String),
  as: Schema.String,
  /** Run alongside the take's other steps instead of in order. */
  background: Schema.optional(Schema.Boolean),
  content: Schema.optional(Schema.String),
  kind: Schema.Literal("agent-draft"),
  note: Schema.optional(Schema.String),
  /**
   * Answer a doc comment with this draft: the newest open comment whose text
   * contains this, so the draft shows on that comment and applying it resolves it.
   */
  answers: Schema.optional(Schema.String),
  /** Swap this text in the doc as it is now, for a one-line change. */
  replaceText: Schema.optional(Schema.Struct({ find: Schema.String, with: Schema.String })),
  replaceSection: Schema.optional(
    Schema.Struct({ from: Schema.String, to: Schema.String, with: Schema.String })
  ),
  /** Revise this bot's open draft instead of proposing a new one. */
  revise: Schema.optional(Schema.Boolean),
  title: Schema.String,
});

/**
 * A bot calls any Cave MCP tool, for the parts of the product the other steps
 * don't cover (tasks, secrets…). String arguments can use `{channel}`, `{doc}`,
 * `{tribe}`, `{saved.<name>.<field>}` for a result an earlier call saved, and
 * `{secretEnv:<project>/<environment>}` for a secret environment's id.
 */
export const AgentCallStepSchema = Schema.Struct({
  ...StepBase,
  args: Schema.Record(Schema.String, Schema.Unknown),
  as: Schema.String,
  background: Schema.optional(Schema.Boolean),
  /** Wait this long first, for a background call that should land mid-take. */
  delayMs: Schema.optional(Schema.Number),
  kind: Schema.Literal("agent-call"),
  /** Keep the result under this name for later `{saved.<name>.<field>}` arguments. */
  save: Schema.optional(Schema.String),
  tool: Schema.String,
});

/**
 * The viewer drags across a piece of text to select it, optionally then
 * right-clicking it for the context menu.
 */
export const SelectStepSchema = Schema.Struct({
  ...StepBase,
  /** Right-click the selection afterwards. */
  contextMenu: Schema.optional(Schema.Boolean),
  /** The element the text is in, e.g. the doc editor. */
  in: TargetSchema,
  kind: Schema.Literal("select"),
  text: Schema.String,
});

/** The viewer clicks an element, moving the cursor there first. */
export const ClickStepSchema = Schema.Struct({
  ...StepBase,
  /** Come at the element from above and to the right, clear of hover popups. */
  approach: Schema.optional(Schema.Literal("above")),
  /** Hover this first, for controls that only appear on hover. */
  hover: Schema.optional(TargetSchema),
  kind: Schema.Literal("click"),
  /** Where the cursor rests afterwards, so it doesn't sit on hover popups. */
  rest: Schema.optional(PointSchema),
  target: TargetSchema,
  /** After the click, the URL must contain this; otherwise the element is clicked directly. */
  thenUrlContains: Schema.optional(Schema.String),
  /** After the click, this must be on screen; otherwise the click is tried again. */
  thenVisible: Schema.optional(TargetSchema),
});

/** The viewer types into an element, word by word. */
export const TypeStepSchema = Schema.Struct({
  ...StepBase,
  into: TargetSchema,
  kind: Schema.Literal("type"),
  text: Schema.String,
});

/** Navigate the page to a path in the app. */
export const OpenStepSchema = Schema.Struct({
  ...StepBase,
  kind: Schema.Literal("open"),
  path: Schema.String,
});

/** Let time pass: a beat to read, or until an element shows up. */
export const WaitStepSchema = Schema.Struct({
  ...StepBase,
  for: Schema.optional(TargetSchema),
  kind: Schema.Literal("wait"),
  ms: Schema.optional(Schema.Number),
});

/** Scroll an element into the middle of its scroll area. */
export const ScrollStepSchema = Schema.Struct({
  ...StepBase,
  kind: Schema.Literal("scroll"),
  to: TargetSchema,
});

/**
 * Type a prompt into the terminal take's coding agent and wait for it to
 * finish. `until` is a pattern in the terminal screen that marks it done.
 */
export const TerminalPromptStepSchema = Schema.Struct({
  ...StepBase,
  kind: Schema.Literal("terminal-prompt"),
  prompt: Schema.String,
  until: Schema.String,
  /** Also wait for this bot's draft to exist before the step ends. */
  waitForDraftBy: Schema.optional(Schema.String),
});

export const StepSchema = Schema.Union([
  SayStepSchema,
  AgentSayStepSchema,
  AgentDraftStepSchema,
  AgentCallStepSchema,
  ClickStepSchema,
  SelectStepSchema,
  TypeStepSchema,
  OpenStepSchema,
  WaitStepSchema,
  ScrollStepSchema,
  TerminalPromptStepSchema,
]);
export type Step = typeof StepSchema.Type;

/** The window a take is shown in on the desktop. */
export const WindowSchema = Schema.Struct({
  /** The app name in the menu bar. */
  app: Schema.String,
  title: Schema.String,
});

export const TerminalSchema = Schema.Struct({
  /** agent-browser session showing the terminal page. */
  browserSession: Schema.String,
  /**
   * Command started in the tmux session before the take, e.g. the coding
   * agent. It can use `{channel}`, `{doc}` and `{tribe}`.
   */
  command: Schema.optional(Schema.String),
  /** Working directory for `command`. */
  cwd: Schema.optional(Schema.String),
  /** The terminal page's tab text, e.g. `zsh — ~/launch-notes`. Defaults to the window title. */
  tab: Schema.optional(Schema.String),
  /** tmux session the terminal page shows. */
  tmux: Schema.String,
});

export const TakeSchema = Schema.Struct({
  /**
   * Frames per second to record at. Defaults to 24 for the browser and 15 for
   * a terminal: agent-browser abandons a recording whose encoder falls behind, which
   * happens at 2× scale when the machine is busy.
   */
  fps: Schema.optional(Schema.Number),
  /** Steps run unrecorded instead of a skipped live take, so the story stays the same. */
  fallback: Schema.optional(Schema.Array(StepSchema)),
  id: Schema.String,
  /**
   * `browser` records the app; `terminal` records the terminal page running a
   * live coding agent, which `--skip-live` skips in favour of its `fallback`.
   */
  source: Schema.Literals(["browser", "terminal"]),
  /** App path opened before recording starts, e.g. `/tribe/cave/chat`. */
  start: Schema.optional(Schema.String),
  /**
   * App paths opened off camera before `start`. The app remembers the last
   * page of each section, so visiting e.g. `/tribe/{tribe}/tasks` makes its
   * nav link land on the list instead of a page from an earlier take.
   */
  visit: Schema.optional(Schema.Array(Schema.String)),
  steps: Schema.Array(StepSchema),
  /** For a `terminal` take: the tmux session it types into, and what to start there first. */
  terminal: Schema.optional(TerminalSchema),
  window: WindowSchema,
});
export type Take = typeof TakeSchema.Type;

/** Someone in the demo. People post with an API key; bots with a bot token. */
export const CastMemberSchema = Schema.Struct({
  kind: Schema.Literals(["owner", "member", "bot"]),
  /** MCP client name a bot connects as (it decides the message badge), e.g. `gemini-cli`. */
  mcpClient: Schema.optional(Schema.String),
  name: Schema.String,
  /** Provider logo for a bot, one of Cave's bot avatars, e.g. `gemini`. */
  provider: Schema.optional(Schema.String),
});
export type CastMember = typeof CastMemberSchema.Type;

/**
 * A screenshot for the release page, taken from a take's raw recording (the
 * real app, without the desktop frame) just after one of its steps.
 */
export const ReleaseStillSchema = Schema.Struct({
  /** Seconds after the step ends; negative to take it before. */
  after: Schema.optional(Schema.Number),
  /** Part of the 1440 × 810 app window to keep, in CSS pixels; the whole window if left out. */
  crop: Schema.optional(
    Schema.Struct({ h: Schema.Number, w: Schema.Number, x: Schema.Number, y: Schema.Number })
  ),
  /** The file is `<spec id>-<name>.webp`. */
  name: Schema.String,
  /** The step's id, or its index in the take when it has none. */
  step: Schema.Union([Schema.String, Schema.Number]),
  take: Schema.String,
});
export type ReleaseStill = typeof ReleaseStillSchema.Type;

/** What `demo release` writes for the release page: the poster frame and screenshots. */
export const ReleaseSchema = Schema.Struct({
  /** Seconds into the finished video for the poster. */
  poster: Schema.Number,
  stills: Schema.Array(ReleaseStillSchema),
});

export const DemoSpecSchema = Schema.Struct({
  cast: Schema.Record(Schema.String, CastMemberSchema),
  channel: Schema.String,
  doc: Schema.Struct({ content: Schema.String, title: Schema.String }),
  endCard: Schema.Struct({ subtitle: Schema.String, title: Schema.String }),
  id: Schema.String,
  release: Schema.optional(ReleaseSchema),
  takes: Schema.Array(TakeSchema),
  title: Schema.String,
});
export type DemoSpec = typeof DemoSpecSchema.Type;

/** The box of an element in the 1440 × 810 app window, in CSS pixels. */
export const BoxSchema = Schema.Struct({
  h: Schema.Number,
  w: Schema.Number,
  x: Schema.Number,
  y: Schema.Number,
});
export type Box = typeof BoxSchema.Type;

/**
 * What the recorder logged for one step: seconds since its take started
 * recording, the moment it acted (a click lands, a message arrives), and the
 * element's box.
 */
export const StepLogSchema = Schema.Struct({
  at: Schema.Number,
  /** Ran alongside the take's other steps, so it doesn't take up time in the cut. */
  background: Schema.optional(Schema.Boolean),
  box: Schema.optional(BoxSchema),
  camera: Schema.optional(CameraHintSchema),
  end: Schema.Number,
  id: Schema.String,
  kind: Schema.String,
  pace: Schema.optional(PaceSchema),
  start: Schema.Number,
});
export type StepLog = typeof StepLogSchema.Type;

/** Everything the recorder wrote for one take. */
export const TakeLogSchema = Schema.Struct({
  duration: Schema.Number,
  file: Schema.String,
  steps: Schema.Array(StepLogSchema),
  take: Schema.String,
});
export type TakeLog = typeof TakeLogSchema.Type;

export const RecordingLogSchema = Schema.Struct({
  recordedAt: Schema.String,
  spec: Schema.String,
  takes: Schema.Array(TakeLogSchema),
});
export type RecordingLog = typeof RecordingLogSchema.Type;

/**
 * What the seed hands the recorder: where the stack is, the channel and doc,
 * and each cast member's token. Written to a git-ignored file; never commit it.
 */
export const SeedStateSchema = Schema.Struct({
  apiUrl: Schema.String,
  channelId: Schema.String,
  docId: Schema.optional(Schema.String),
  tokens: Schema.Record(Schema.String, Schema.String),
  tribeSlug: Schema.String,
});
export type SeedState = typeof SeedStateSchema.Type;
