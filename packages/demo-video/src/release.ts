import { Console, Effect, FileSystem, Path } from "effect";
import { END_CARD_SECONDS } from "./demo.constant.ts";
import { readRecordingLog, readSpec, runCommand } from "./demo.io.ts";
import { mediaDuration } from "./music.ts";
import { musicCaptions, stillFilter, stillSeconds } from "./release.util.ts";

/** Screenshots are this wide on the release page (twice the column, for sharp text). */
const STILL_WIDTH = 1600;
const POSTER_WIDTH = 1280;

const ffmpeg = (args: readonly string[]) =>
  runCommand({ args: ["-nostdin", "-v", "error", "-y", ...args], command: "ffmpeg" });

/**
 * Writes what the release page needs from a finished demo into `outDir`:
 * the video encoded for the web, its poster, captions, and the screenshots
 * the spec's `release.stills` ask for, cut from the raw recordings.
 */
export const makeRelease = ({
  logFile,
  outDir,
  specFile,
}: {
  readonly logFile: string;
  readonly outDir: string;
  readonly specFile: string;
}) =>
  Effect.gen(function* makeReleaseEffect() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const { dir, spec } = yield* readSpec({ file: specFile });
    const { release } = spec;
    if (release === undefined) {
      return yield* Effect.fail(new Error(`${specFile} has no "release" section.`));
    }
    const log = yield* readRecordingLog({ file: logFile });
    const video = path.resolve(dir, `${spec.id}.mp4`);
    const duration = yield* mediaDuration({ file: video });
    yield* fs.makeDirectory(outDir, { recursive: true });
    const out = (name: string) => path.resolve(outDir, name);

    yield* ffmpeg([
      "-i",
      video,
      ...["-c:v", "libx264", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p"],
      ...["-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart"],
      out(`${spec.id}.mp4`),
    ]);
    yield* ffmpeg([
      ...["-ss", String(release.poster), "-i", video, "-frames:v", "1"],
      ...["-vf", `scale=${POSTER_WIDTH}:-2:flags=lanczos`, "-q:v", "4"],
      out(`${spec.id}.jpg`),
    ]);
    yield* fs.writeFileString(
      out(`${spec.id}.vtt`),
      musicCaptions({ duration, fadeSeconds: END_CARD_SECONDS })
    );
    for (const still of release.stills) {
      const seconds = stillSeconds({ log, still });
      const takeLog = log.takes.find((each) => each.take === still.take);
      if (seconds === undefined || takeLog === undefined) {
        return yield* Effect.fail(
          new Error(`Still "${still.name}": the log has no step ${still.step} in take ${still.take}.`)
        );
      }
      yield* ffmpeg([
        ...["-ss", seconds.toFixed(3), "-i", path.resolve(path.dirname(logFile), takeLog.file)],
        ...["-frames:v", "1", "-vf", stillFilter({ still, width: STILL_WIDTH })],
        ...["-c:v", "libwebp", "-quality", "84"],
        out(`${spec.id}-${still.name}.webp`),
      ]);
    }
    yield* Console.log(
      `Wrote ${spec.id}.mp4, .jpg, .vtt and ${release.stills.length} screenshots to ${outDir}`
    );
  });
