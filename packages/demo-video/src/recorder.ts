import {
  Clock,
  Console,
  Effect,
  Fiber,
  FileSystem,
  Option,
  Path,
  Ref,
  Schedule,
  Schema,
} from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { agentCall, agentDraft, agentSay, say, waitForDraftBy } from "./agents.ts";
import type { Scene } from "./agents.ts";
import type { Browser } from "./browser.ts";
import { makeBrowser } from "./browser.ts";
import { mediaDuration } from "./music.ts";
import { BoxSchema, PointSchema, RecordingLogSchema } from "./demo.schema.ts";
import type { Box, RecordingLog, Step, StepLog, Take, TakeLog } from "./demo.schema.ts";
import {
  beatAfter,
  boxScript,
  centreOf,
  clickScript,
  scrollNeeded,
  secondsSince,
  stepId,
  textRangeScript,
  typingChunks,
} from "./recorder.util.ts";
import type { TargetQuery } from "./recorder.util.ts";
import { fillTemplate } from "./seed.util.ts";

type ClickStep = Extract<Step, { readonly kind: "click" }>;
type TerminalPromptStep = Extract<Step, { readonly kind: "terminal-prompt" }>;

/** What one recording run needs beyond the scene. */
export interface RecorderOptions {
  readonly appUrl: string;
  /** agent-browser session signed in as the owner. */
  readonly browserSession: string;
  /** Folder the takes and `log.json` go in. */
  readonly outDir: string;
  /** Skip live takes (the coding agent in a terminal) and run their fallback steps instead. */
  readonly skipLive: boolean;
  /** Record only these takes, keeping the others already in the log. */
  readonly only: readonly string[];
}

/** What a step reports for the log: when its action landed, and on what. */
interface Moment {
  readonly at?: number;
  readonly box?: Box;
}

/** Opens a page, trying again if it is slow to load (opening has no side effects). */
const openPage = ({ browser, url }: { readonly browser: Browser; readonly url: string }) =>
  browser.run(["open", url]).pipe(Effect.retry({ schedule: Schedule.spaced("2 seconds"), times: 2 }));

const isBackground = (step: Step) => "background" in step && step.background === true;

const sleep = (ms: number) => Effect.sleep(`${Math.max(0, Math.round(ms))} millis`);

const VIEWPORT_HEIGHT = 810;
const UrlSchema = Schema.Struct({ url: Schema.String });
const GLIDE_MS = 450;
const SCROLL_STEP = 220;

/** The pointer and page actions a take uses, on one browser session. */
const pointer = (browser: Browser) => {
  const glide = (point: { readonly x: number; readonly y: number }, durationMs = GLIDE_MS) =>
    browser.run([
      "mouse",
      "move",
      String(point.x),
      String(point.y),
      "--duration",
      String(durationMs),
      "--human",
      "--seed",
      "7",
    ]);
  const press = Effect.andThen(browser.run(["mouse", "down"]), browser.run(["mouse", "up"]));
  const boxOf = (target: TargetQuery) =>
    browser
      .evaluate(boxScript({ target }))
      .pipe(
        Effect.flatMap((value) =>
          value === null
            ? Effect.succeed(Option.none())
            : Schema.decodeUnknownEffect(BoxSchema)(value).pipe(Effect.map(Option.some))
        )
      );
  /** Waits (up to `timeoutMs`) for the target to be on the page, and returns its box. */
  const waitFor = (target: TargetQuery, timeoutMs = 20_000) =>
    boxOf(target).pipe(
      Effect.flatMap((box) =>
        Option.isSome(box)
          ? Effect.succeed(box.value)
          : Effect.fail(new Error(`Not on the page: ${JSON.stringify(target)}`))
      ),
      Effect.retry({ schedule: Schedule.spaced("250 millis"), times: Math.ceil(timeoutMs / 250) })
    );
  /** Scrolls with the wheel until the target sits in the middle of the view, and returns its box. */
  const reveal = (target: TargetQuery) =>
    Effect.gen(function* revealEffect() {
      let box = yield* waitFor(target);
      for (let tries = 0; tries < 8; tries += 1) {
        const direction = scrollNeeded({ box, viewportHeight: VIEWPORT_HEIGHT });
        if (direction === 0) {
          break;
        }
        yield* browser.run(["mouse", "wheel", String(direction * SCROLL_STEP)]);
        yield* sleep(250);
        box = yield* waitFor(target);
      }
      return box;
    });
  return { boxOf, glide, press, reveal, waitFor };
};

type Pointer = ReturnType<typeof pointer>;

const clickStep = ({
  browser,
  ptr,
  step,
}: {
  readonly browser: Browser;
  readonly ptr: Pointer;
  readonly step: ClickStep;
}) =>
  Effect.gen(function* clickStepEffect() {
    if (step.hover !== undefined) {
      yield* ptr.glide(centreOf({ box: yield* ptr.reveal(step.hover) }));
      yield* sleep(200);
    }
    const box = yield* ptr.reveal(step.target);
    const point = centreOf({ box });
    if (step.approach === "above") {
      yield* ptr.glide({ x: point.x + 160, y: point.y - 70 }, 350);
      yield* ptr.glide(point, 280);
    } else {
      yield* ptr.glide(point);
    }
    yield* sleep(120);
    const at = yield* Clock.currentTimeMillis;
    yield* ptr.press;
    if (step.thenVisible !== undefined) {
      yield* sleep(550);
      if (Option.isNone(yield* ptr.boxOf(step.thenVisible))) {
        yield* ptr.glide(centreOf({ box: yield* ptr.waitFor(step.target) }), 150);
        yield* ptr.press;
      }
    }
    if (step.thenUrlContains !== undefined) {
      yield* sleep(700);
      const { url } = yield* browser
        .run(["get", "url"])
        .pipe(Effect.flatMap(Schema.decodeUnknownEffect(UrlSchema)));
      if (!url.includes(step.thenUrlContains)) {
        yield* browser.evaluate(clickScript({ target: step.target }));
      }
    }
    if (step.rest !== undefined) {
      yield* sleep(400);
      yield* ptr.glide(step.rest, 350);
    }
    return { at, box };
  });

const TextRangeSchema = Schema.Struct({ box: BoxSchema, end: PointSchema, start: PointSchema });

/** Drags across a piece of text to select it, then right-clicks it if asked. */
const selectStep = ({
  browser,
  ptr,
  step,
}: {
  readonly browser: Browser;
  readonly ptr: Pointer;
  readonly step: Extract<Step, { readonly kind: "select" }>;
}) =>
  Effect.gen(function* selectStepEffect() {
    yield* ptr.reveal(step.in);
    const range = yield* browser.evaluate(textRangeScript({ target: step.in, text: step.text })).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(TextRangeSchema)),
      Effect.retry({ schedule: Schedule.spaced("250 millis"), times: 40 })
    );
    const at = yield* Clock.currentTimeMillis;
    yield* ptr.glide(range.start);
    yield* browser.run(["mouse", "down"]);
    yield* browser.run([
      "mouse",
      "move",
      String(range.end.x),
      String(range.end.y),
      "--duration",
      "500",
      "--steps",
      "16",
    ]);
    yield* browser.run(["mouse", "up"]);
    if (step.contextMenu === true) {
      yield* sleep(350);
      yield* browser.run(["mouse", "down", "right"]);
      yield* browser.run(["mouse", "up", "right"]);
    }
    return { at, box: range.box };
  });

const typeStep = ({
  browser,
  ptr,
  step,
}: {
  readonly browser: Browser;
  readonly ptr: Pointer;
  readonly step: Extract<Step, { readonly kind: "type" }>;
}) =>
  Effect.gen(function* typeStepEffect() {
    const box = yield* ptr.reveal(step.into);
    yield* ptr.glide(centreOf({ box }));
    const at = yield* Clock.currentTimeMillis;
    yield* ptr.press;
    yield* sleep(250);
    for (const chunk of typingChunks({ text: step.text })) {
      yield* browser.run(["keyboard", "type", chunk]);
    }
    return { at, box };
  });

/** A command in the tmux session behind the terminal page. */
const tmux = (args: readonly string[]) =>
  Effect.gen(function* tmuxEffect() {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    return yield* spawner.string(ChildProcess.make("tmux", args, { stdin: "ignore" }));
  }).pipe(Effect.mapError((cause) => new Error(`tmux ${args[0]} failed.`, { cause })));

const terminalPromptStep = ({
  scene,
  step,
  take,
}: {
  readonly scene: Scene;
  readonly step: TerminalPromptStep;
  readonly take: Take;
}) =>
  Effect.gen(function* terminalPromptStepEffect() {
    const session = take.terminal?.tmux;
    if (session === undefined) {
      return yield* Effect.fail(
        new Error(`Take "${take.id}" has a terminal prompt but no terminal.tmux.`)
      );
    }
    for (const character of step.prompt) {
      yield* tmux(["send-keys", "-t", session, "-l", character]);
      yield* sleep(18);
    }
    yield* sleep(500);
    yield* tmux(["send-keys", "-t", session, "Enter"]);
    const at = yield* Clock.currentTimeMillis;
    const until = new RegExp(step.until, "mu");
    const finished = tmux(["capture-pane", "-t", session, "-p"]).pipe(
      Effect.flatMap((screen) =>
        until.test(screen) ? Effect.void : Effect.fail(new Error("The agent is still working."))
      ),
      Effect.retry({ schedule: Schedule.spaced("1 second"), times: 240 })
    );
    const drafted =
      step.waitForDraftBy === undefined
        ? Effect.void
        : waitForDraftBy({ key: step.waitForDraftBy, scene });
    yield* Effect.all([finished, drafted], { concurrency: "unbounded", discard: true });
    return { at };
  });

const templateValues = (scene: Scene) => ({
  ...Object.fromEntries(scene.saved),
  channel: scene.state.channelId,
  doc: scene.state.docId ?? "",
  tribe: scene.state.tribeSlug,
});

/** Runs one step and reports its action moment and the element it acted on. */
const runStep = ({
  browser,
  ptr,
  scene,
  step,
  take,
  appUrl,
}: {
  readonly appUrl: string;
  readonly browser: Browser;
  readonly ptr: Pointer;
  readonly scene: Scene;
  readonly step: Step;
  readonly take: Take;
}): Effect.Effect<
  Moment,
  unknown,
  ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path
> => {
  switch (step.kind) {
    case "say": {
      return say({ scene, step }).pipe(
        Effect.andThen(Clock.currentTimeMillis),
        Effect.map((at) => ({ at }))
      );
    }
    case "agent-say": {
      return agentSay({ scene, step }).pipe(
        Effect.andThen(Clock.currentTimeMillis),
        Effect.map((at) => ({ at }))
      );
    }
    case "agent-draft": {
      return agentDraft({ scene, step }).pipe(Effect.as({}));
    }
    case "agent-call": {
      return agentCall({ scene, step }).pipe(
        Effect.andThen(Clock.currentTimeMillis),
        Effect.map((at) => ({ at }))
      );
    }
    case "select": {
      return selectStep({ browser, ptr, step });
    }
    case "click": {
      return clickStep({ browser, ptr, step });
    }
    case "type": {
      return typeStep({ browser, ptr, step });
    }
    case "open": {
      return openPage({
        browser,
        url: `${appUrl}${fillTemplate({ template: step.path, values: templateValues(scene) })}`,
      }).pipe(Effect.as({}));
    }
    case "wait": {
      return (
        step.for === undefined ? Effect.void : Effect.asVoid(ptr.waitFor(step.for, 30_000))
      ).pipe(Effect.andThen(sleep(step.ms ?? 0)), Effect.as({}));
    }
    case "scroll": {
      return ptr.reveal(step.to).pipe(Effect.map((box) => ({ box })));
    }
    case "terminal-prompt": {
      return terminalPromptStep({ scene, step, take });
    }
    default: {
      const unknown: never = step;
      return Effect.fail(new Error(`Unknown step: ${JSON.stringify(unknown)}`));
    }
  }
};

/** Starts the take's terminal command (the coding agent) fresh in its tmux session. */
const prepareTerminal = ({
  browser,
  scene,
  take,
}: {
  readonly browser: Browser;
  readonly scene: Scene;
  readonly take: Take;
}) =>
  Effect.gen(function* prepareTerminalEffect() {
    const { terminal } = take;
    if (terminal === undefined) {
      return;
    }
    // The page outlives takes, so always set its tab, or it keeps the last take's.
    const tab = terminal.tab ?? take.window.title;
    yield* browser.evaluate(
      `(() => { const el = document.querySelector(".tab"); if (el) el.textContent = ${JSON.stringify(tab)}; return true; })()`
    );
    yield* tmux(["send-keys", "-t", terminal.tmux, "C-c"]);
    yield* sleep(400);
    yield* tmux(["send-keys", "-t", terminal.tmux, "C-c"]);
    yield* sleep(1500);
    yield* tmux(["send-keys", "-t", terminal.tmux, "clear", "Enter"]);
    yield* sleep(400);
    if (terminal.command !== undefined) {
      const cd = terminal.cwd === undefined ? "" : `cd ${JSON.stringify(terminal.cwd)} && `;
      const command = fillTemplate({ template: terminal.command, values: templateValues(scene) });
      yield* tmux(["send-keys", "-t", terminal.tmux, `${cd}${command}`, "Enter"]);
      yield* sleep(5000);
    }
  });

/** Opens the take's start page and parks the pointer, before recording. */
const prepareBrowser = ({
  appUrl,
  browser,
  scene,
  take,
}: {
  readonly appUrl: string;
  readonly browser: Browser;
  readonly scene: Scene;
  readonly take: Take;
}) =>
  Effect.gen(function* prepareBrowserEffect() {
    for (const path of take.visit ?? []) {
      yield* openPage({
        browser,
        url: `${appUrl}${fillTemplate({ template: path, values: templateValues(scene) })}`,
      });
      yield* sleep(2500);
    }
    if (take.start !== undefined) {
      yield* openPage({
        browser,
        url: `${appUrl}${fillTemplate({ template: take.start, values: templateValues(scene) })}`,
      });
      yield* sleep(4000);
    }
    yield* browser.run(["mouse", "move", "1000", "420"]);
  });

/** Runs one step, timing it, and returns its log entry. */
const loggedStep = ({
  index,
  run,
  startMs,
  step,
}: {
  readonly index: number;
  readonly run: Effect.Effect<
    Moment,
    unknown,
    ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path
  >;
  readonly startMs: number;
  readonly step: Step;
}) =>
  Effect.gen(function* loggedStepEffect() {
    const begin = yield* Clock.currentTimeMillis;
    const moment = yield* run.pipe(
      Effect.mapError(
        (cause) => new Error(`Step ${stepId({ index, step })} (${step.kind}) failed.`, { cause })
      )
    );
    yield* sleep(beatAfter({ step }));
    const finish = yield* Clock.currentTimeMillis;
    const time = (ms: number) => secondsSince({ nowMs: ms, startMs });
    const background = "background" in step && step.background === true;
    const entry: StepLog = {
      at: time(moment.at ?? begin),
      end: time(finish),
      id: stepId({ index, step }),
      kind: step.kind,
      start: time(begin),
      ...(background ? { background } : {}),
      ...(moment.box === undefined ? {} : { box: moment.box }),
      ...(step.camera === undefined ? {} : { camera: step.camera }),
      ...(step.pace === undefined ? {} : { pace: step.pace }),
    };
    return entry;
  });

/**
 * Records one take: starts the recording, runs the steps in order (background
 * steps alongside them), logs each step's timing and element box, and stops.
 */
const recordTake = ({
  file,
  options,
  scene,
  take,
}: {
  readonly file: string;
  readonly options: RecorderOptions;
  readonly scene: Scene;
  readonly take: Take;
}) =>
  Effect.gen(function* recordTakeEffect() {
    const session = take.terminal?.browserSession ?? options.browserSession;
    const browser = yield* makeBrowser({ session });
    const ptr = pointer(browser);
    if (take.source === "terminal") {
      yield* prepareTerminal({ browser, scene, take });
    }
    yield* prepareBrowser({ appUrl: options.appUrl, browser, scene, take });
    yield* warmUpRecording({ browser, file });
    yield* browser.run([
      "record",
      "start",
      file,
      ...(take.source === "browser" ? ["--cursor"] : []),
      "--fps",
      String(take.fps ?? (take.source === "terminal" ? 15 : 24)),
    ]);
    const startMs = yield* Clock.currentTimeMillis;
    const logs = yield* Ref.make<readonly StepLog[]>([]);
    const record = (step: Step, index: number) =>
      loggedStep({
        index,
        run: runStep({ appUrl: options.appUrl, browser, ptr, scene, step, take }),
        startMs,
        step,
      }).pipe(Effect.flatMap((entry) => Ref.update(logs, (all) => [...all, entry])));
    const indexed = take.steps.map((step, index) => ({ index, step }));
    const background = yield* Effect.forkChild(
      Effect.forEach(
        indexed.filter(({ step }) => isBackground(step)),
        ({ index, step }) => record(step, index),
        { concurrency: "unbounded", discard: true }
      )
    );
    const steps = Effect.forEach(
      indexed.filter(({ step }) => !isBackground(step)),
      ({ index, step }) => record(step, index),
      { discard: true }
    );
    const stopReport = yield* Ref.make<typeof StopReportSchema.Type>({});
    const stop = browser.run(["record", "stop"]).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(StopReportSchema)),
      Effect.tap((report) => Ref.set(stopReport, report))
    );
    yield* steps.pipe(
      Effect.ensuring(
        stop.pipe(
          Effect.catch((cause) => Console.log(`    stopping the recording failed: ${cause.message}`))
        )
      )
    );
    const duration = secondsSince({ nowMs: yield* Clock.currentTimeMillis, startMs });
    yield* Fiber.join(background);
    yield* checkRecording({ duration, file, report: yield* Ref.get(stopReport), take: take.id });
    const all = yield* Ref.get(logs);
    const takeLog: TakeLog = {
      duration,
      file: file.slice(file.lastIndexOf("/") + 1),
      steps: all.toSorted((a, b) => a.start - b.start),
      take: take.id,
    };
    return takeLog;
  });

const StopReportSchema = Schema.Struct({
  capturedFrames: Schema.optional(Schema.Number),
  frames: Schema.optional(Schema.Number),
});

/** Repaints the page without changing how it looks, so the screencast sends a frame. */
const REPAINT_SCRIPT =
  "(() => { const s = document.body.style; s.outline = s.outline === '0px solid transparent' ? '' : '0px solid transparent'; return true; })()";

/**
 * Probes the browser's screencast before a take: records for a second while
 * repainting, and checks frames arrived. Right after another session's
 * recording, a screencast can start without delivering any frames; trying
 * again once it's healthy keeps the take from coming out empty.
 */
const warmUpRecording = ({ browser, file }: { readonly browser: Browser; readonly file: string }) =>
  Effect.gen(function* warmUpRecordingEffect() {
    const fs = yield* FileSystem.FileSystem;
    const scratch = `${file}.warmup.mp4`;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      yield* browser.run(["record", "start", scratch, "--fps", "30"]);
      for (let poke = 0; poke < 4; poke += 1) {
        yield* sleep(300);
        yield* Effect.ignore(browser.evaluate(REPAINT_SCRIPT));
      }
      const report = yield* browser
        .run(["record", "stop"])
        .pipe(Effect.flatMap(Schema.decodeUnknownEffect(StopReportSchema)));
      yield* fs.remove(scratch, { force: true });
      if ((report.capturedFrames ?? 1) > 0) {
        return;
      }
      yield* Console.log(`    the screencast sent no frames; trying again (${attempt}/4)`);
      yield* sleep(1500);
    }
    return yield* Effect.fail(
      new Error(`The "${browser.session}" browser isn't sending screencast frames. Restart its agent-browser session and record again.`)
    );
  });

/** Fails clearly when a take's file is missing or much shorter than the take. */
const checkRecording = ({
  duration,
  file,
  report,
  take,
}: {
  readonly duration: number;
  readonly file: string;
  readonly report: typeof StopReportSchema.Type;
  readonly take: string;
}) =>
  mediaDuration({ file }).pipe(
    Effect.orElseSucceed(() => 0),
    Effect.flatMap((recorded) =>
      recorded >= duration * 0.8
        ? Effect.void
        : Effect.fail(
            new Error(
              `The recording of "${take}" is ${recorded.toFixed(1)} s for a ${duration.toFixed(1)} s take (${report.capturedFrames ?? "?"} frames captured, ${report.frames ?? "?"} written), so the browser didn't record it. Run the record again.`
            )
          )
    )
  );

/** Runs a take's fallback steps off camera, so a skipped live take still leaves the doc as the story needs. */
const runFallback = ({
  options,
  scene,
  take,
}: {
  readonly options: RecorderOptions;
  readonly scene: Scene;
  readonly take: Take;
}) =>
  Effect.gen(function* runFallbackEffect() {
    const browser = yield* makeBrowser({ session: options.browserSession });
    const ptr = pointer(browser);
    yield* Effect.forEach(
      take.fallback ?? [],
      (step) => runStep({ appUrl: options.appUrl, browser, ptr, scene, step, take }),
      { discard: true }
    );
  });

const readExistingLog = ({ file }: { readonly file: string }) =>
  Effect.gen(function* readExistingLogEffect() {
    const fs = yield* FileSystem.FileSystem;
    if (!(yield* fs.exists(file))) {
      return null;
    }
    const text = yield* fs.readFileString(file);
    return yield* Schema.decodeUnknownEffect(Schema.fromJsonString(RecordingLogSchema))(text).pipe(
      Effect.orElseSucceed(() => null)
    );
  });

/**
 * Records every take in the spec (or the `only` ones) into `outDir`, writing
 * `log.json` after each take, so the renderer can cut and frame them.
 */
export const recordDemo = ({
  options,
  scene,
  specFile,
}: {
  readonly options: RecorderOptions;
  readonly scene: Scene;
  readonly specFile: string;
}) =>
  Effect.gen(function* recordDemoEffect() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* fs.makeDirectory(options.outDir, { recursive: true });
    const logFile = path.join(options.outDir, "log.json");
    const previous =
      options.only.length > 0 ? yield* readExistingLog({ file: logFile }) : undefined;
    let takes: readonly TakeLog[] = previous?.takes ?? [];
    for (const take of scene.spec.takes) {
      const live = take.source === "terminal";
      const chosen = options.only.length === 0 || options.only.includes(take.id);
      if (!chosen || (live && options.skipLive)) {
        if (live && options.skipLive) {
          yield* Console.log(`  ${take.id}: skipped live take, running its fallback`);
          yield* runFallback({ options, scene, take });
        }
        continue;
      }
      yield* Console.log(`  ${take.id}: recording`);
      const file = path.resolve(options.outDir, `${take.id}.mp4`);
      const takeLog = yield* recordTake({ file, options, scene, take });
      takes = [...takes.filter((existing) => existing.take !== take.id), takeLog];
      const log: RecordingLog = {
        recordedAt: new Date().toISOString(),
        spec: path.relative(options.outDir, path.resolve(specFile)),
        takes,
      };
      yield* fs.writeFileString(logFile, `${JSON.stringify(log, null, 2)}\n`);
      yield* Console.log(
        `  ${take.id}: ${takeLog.duration.toFixed(1)} s, ${takeLog.steps.length} steps`
      );
    }
    return logFile;
  });
