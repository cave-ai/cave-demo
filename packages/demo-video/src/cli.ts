import { BunRuntime } from "@effect/platform-bun";
import * as BunServices from "@effect/platform-bun/BunServices";
import { Console, Effect, FileSystem, Option, Path } from "effect";
import { Argument, Command, Flag } from "effect/cli";
import { makeBrowser } from "./browser.ts";
import { readJsonFile, readSpec } from "./demo.io.ts";
import { SeedStateSchema } from "./demo.schema.ts";
import { cutClips, swapSong } from "./music.ts";
import { recordDemo } from "./recorder.ts";
import { makeRelease } from "./release.ts";
import { renderDemo } from "./render.ts";
import { resetScene, seedDemo, writeState } from "./seed.ts";

const specArgument = Argument.String("spec").pipe(
  Argument.withDescription("Path to the demo's spec, e.g. videos/docs-review/demo.json.")
);

const logFlag = Flag.String("log").pipe(
  Flag.withDefault("recording/log.json"),
  Flag.withDescription("Recorder log, relative to the spec's folder.")
);

const assetsFlag = Flag.String("assets").pipe(
  Flag.withDefault("assets"),
  Flag.withDescription("Folder with icon.png and fonts/, relative to the spec's folder.")
);

const outFlag = Flag.String("out").pipe(
  Flag.withDefault("master/silent.mp4"),
  Flag.withDescription("Silent master to write, relative to the spec's folder.")
);

const secondsFlag = Flag.Finite("seconds").pipe(
  Flag.optional,
  Flag.withDescription("Render only the first N seconds, for a quick preview.")
);

const inSpecFolder = ({ file, spec }: { readonly file: string; readonly spec: string }) =>
  file.startsWith("/") ? file : `${spec.slice(0, Math.max(0, spec.lastIndexOf("/") + 1))}${file}`;

const renderCommand = Command.make(
  "render",
  { assets: assetsFlag, log: logFlag, out: outFlag, seconds: secondsFlag, spec: specArgument },
  ({ assets, log, out, seconds, spec }) =>
    renderDemo({
      assetsDir: inSpecFolder({ file: assets, spec }),
      logFile: inSpecFolder({ file: log, spec }),
      outFile: inSpecFolder({ file: out, spec }),
      seconds: Option.getOrUndefined(seconds),
      specFile: spec,
    }).pipe(
      Effect.flatMap(({ duration, outFile }) =>
        Console.log(`Wrote ${outFile} (${duration.toFixed(1)} s)`)
      )
    )
).pipe(Command.withDescription("Render the silent master from a spec and its recording."));

const stateFlag = Flag.String("state").pipe(
  Flag.withDefault(".demo/state.json"),
  Flag.withDescription("Seed state with local tokens (git-ignored), relative to the spec's folder.")
);

const stackFlags = {
  api: Flag.String("api").pipe(
    Flag.withDefault("http://127.0.0.1:3101"),
    Flag.withDescription("Local API URL.")
  ),
  avatarBase: Flag.String("avatar-base").pipe(
    Flag.withDefault("https://bot-avatars.localhost"),
    Flag.withDescription("Where the bots' provider logos are served (<provider>.svg).")
  ),
  browserApi: Flag.String("browser-api").pipe(
    Flag.withDefault("https://api.cave-effect.localhost"),
    Flag.withDescription("API URL as the signed-in browser reaches it.")
  ),
  database: Flag.String("database").pipe(
    Flag.withDefault(
      process.env.DATABASE_URL ??
        "postgresql://postgres:postgres@127.0.0.1:5432/cave?sslmode=disable"
    ),
    Flag.withDescription("Local Postgres URL.")
  ),
  session: Flag.String("session").pipe(
    Flag.withDefault("kevin"),
    Flag.withDescription("agent-browser session signed in as the spec's owner.")
  ),
};

const configOf = (flags: {
  readonly api: string;
  readonly avatarBase: string;
  readonly browserApi: string;
  readonly database: string;
}) => ({
  apiUrl: flags.api,
  avatarBase: flags.avatarBase,
  browserApiUrl: flags.browserApi,
  databaseUrl: flags.database,
});

const seedCommand = Command.make(
  "seed",
  { ...stackFlags, spec: specArgument, state: stateFlag },
  (flags) =>
    Effect.gen(function* seedCommandEffect() {
      const { spec } = yield* readSpec({ file: flags.spec });
      const browser = yield* makeBrowser({ session: flags.session });
      yield* Console.log(`Seeding ${spec.title}`);
      yield* seedDemo({
        browser,
        config: configOf(flags),
        spec,
        stateFile: inSpecFolder({ file: flags.state, spec: flags.spec }),
      });
    })
).pipe(
  Command.withDescription(
    "Create the spec's cast, bots and channel on the local stack (idempotent)."
  )
);

const resetCommand = Command.make(
  "reset",
  { ...stackFlags, spec: specArgument, state: stateFlag },
  (flags) =>
    Effect.gen(function* resetCommandEffect() {
      const { dir, spec } = yield* readSpec({ file: flags.spec });
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const stateFile = inSpecFolder({ file: flags.state, spec: flags.spec });
      const state = yield* readJsonFile({ file: stateFile, schema: SeedStateSchema });
      const docContent = yield* fs.readFileString(path.resolve(dir, spec.doc.content));
      const docId = yield* resetScene({ config: configOf(flags), docContent, spec, state });
      yield* writeState({ state: { ...state, docId }, stateFile });
      yield* Console.log(`Fresh doc ${docId} in a clean #${spec.channel}`);
    })
).pipe(Command.withDescription("Empty the demo channel and start from a fresh doc."));

const recordCommand = Command.make(
  "record",
  {
    ...stackFlags,
    app: Flag.String("app").pipe(
      Flag.withDefault("https://cave-effect.localhost"),
      Flag.withDescription("App URL the browser opens.")
    ),
    out: Flag.String("out").pipe(
      Flag.withDefault("recording"),
      Flag.withDescription("Folder for the takes and log.json, relative to the spec's folder.")
    ),
    skipLive: Flag.Boolean("skip-live").pipe(
      Flag.withDefault(false),
      Flag.withDescription("Skip the live coding-agent take and run its scripted fallback instead.")
    ),
    spec: specArgument,
    state: stateFlag,
    take: Flag.String("take").pipe(
      Flag.withDefault(""),
      Flag.withDescription(
        "Re-record only these takes (comma-separated), keeping the rest of the log and the doc."
      )
    ),
  },
  (flags) =>
    Effect.gen(function* recordCommandEffect() {
      const { dir, spec } = yield* readSpec({ file: flags.spec });
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const stateFile = inSpecFolder({ file: flags.state, spec: flags.spec });
      let state = yield* readJsonFile({ file: stateFile, schema: SeedStateSchema });
      const only = flags.take
        .split(",")
        .map((id) => id.trim())
        .filter((id) => id !== "");
      if (only.length === 0) {
        const docContent = yield* fs.readFileString(path.resolve(dir, spec.doc.content));
        const docId = yield* resetScene({ config: configOf(flags), docContent, spec, state });
        state = { ...state, docId };
        yield* writeState({ state, stateFile });
      }
      yield* Console.log(`Recording ${spec.title}`);
      const logFile = yield* recordDemo({
        options: {
          appUrl: flags.app,
          browserSession: flags.session,
          only,
          outDir: inSpecFolder({ file: flags.out, spec: flags.spec }),
          skipLive: flags.skipLive,
        },
        scene: { dir, saved: new Map(), spec, state },
        specFile: flags.spec,
      });
      yield* Console.log(`Wrote ${logFile}`);
    })
).pipe(
  Command.withDescription(
    "Reset the scene and record every take, logging step times and element boxes."
  )
);

const clipsFlags = {
  clips: Flag.String("clips").pipe(
    Flag.withDefault("clips"),
    Flag.withDescription("Folder for one clip per take, relative to the spec's folder.")
  ),
  log: logFlag,
  spec: specArgument,
};

const clipsCommand = Command.make(
  "clips",
  {
    ...clipsFlags,
    video: Flag.String("video").pipe(
      Flag.withDefault(""),
      Flag.withDescription("Finished video to cut (default: <spec id>.mp4 in the spec's folder).")
    ),
  },
  (flags) =>
    Effect.gen(function* clipsCommandEffect() {
      const { spec } = yield* readSpec({ file: flags.spec });
      yield* cutClips({
        clipsDir: inSpecFolder({ file: flags.clips, spec: flags.spec }),
        logFile: inSpecFolder({ file: flags.log, spec: flags.spec }),
        specFile: flags.spec,
        video: inSpecFolder({
          file: flags.video === "" ? `${spec.id}.mp4` : flags.video,
          spec: flags.spec,
        }),
      });
    })
).pipe(Command.withDescription("Cut the finished video into one clip per take."));

const songCommand = Command.make(
  "song",
  {
    ...clipsFlags,
    master: Flag.String("master").pipe(
      Flag.withDefault("master/silent.mp4"),
      Flag.withDescription("Silent master, relative to the spec's folder.")
    ),
    offset: Flag.Finite("offset").pipe(
      Flag.withDefault(0),
      Flag.withDescription("Seconds into the song to start from.")
    ),
    track: Argument.String("song").pipe(
      Argument.withDescription(
        "The song file (mp3, m4a, wav…), relative to the spec's folder or absolute."
      )
    ),
  },
  (flags) =>
    Effect.gen(function* songCommandEffect() {
      const { spec } = yield* readSpec({ file: flags.spec });
      const video = inSpecFolder({ file: `${spec.id}.mp4`, spec: flags.spec });
      const duration = yield* swapSong({
        master: inSpecFolder({ file: flags.master, spec: flags.spec }),
        offset: flags.offset,
        outFile: video,
        song: inSpecFolder({ file: flags.track, spec: flags.spec }),
      });
      yield* Console.log(`Wrote ${video} (${duration.toFixed(1)} s)`);
      yield* cutClips({
        clipsDir: inSpecFolder({ file: flags.clips, spec: flags.spec }),
        logFile: inSpecFolder({ file: flags.log, spec: flags.spec }),
        specFile: flags.spec,
        video,
      });
    })
).pipe(Command.withDescription("Lay a song under the silent master, then cut the clips."));

const releaseCommand = Command.make(
  "release",
  {
    log: logFlag,
    out: Flag.String("out").pipe(
      Flag.withDefault("release"),
      Flag.withDescription(
        "Folder for the release page's files, relative to the spec's folder (e.g. the site's public/releases)."
      )
    ),
    spec: specArgument,
  },
  (flags) =>
    makeRelease({
      logFile: inSpecFolder({ file: flags.log, spec: flags.spec }),
      outDir: inSpecFolder({ file: flags.out, spec: flags.spec }),
      specFile: flags.spec,
    })
).pipe(
  Command.withDescription(
    "Write the web video, poster, captions and screenshots for the release page."
  )
);

const cli = Command.make("demo").pipe(
  Command.withDescription("Record and render Cave product demo videos from a spec."),
  Command.withSubcommands([
    seedCommand,
    resetCommand,
    recordCommand,
    renderCommand,
    songCommand,
    clipsCommand,
    releaseCommand,
  ])
);

BunRuntime.runMain(Command.run(cli, { version: "0.0.1" }).pipe(Effect.provide(BunServices.layer)));
