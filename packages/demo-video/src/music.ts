import { Console, Effect, FileSystem, Path } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { CROSSFADE_SECONDS, END_CARD_SECONDS } from "./demo.constant.ts";
import { readRecordingLog, readSpec, runCommand } from "./demo.io.ts";
import { clipFades, clipRanges, songFilter } from "./music.util.ts";
import { layOutTakes, withSpecDirections } from "./timeline.util.ts";

/** A media file's length in seconds, from ffprobe. */
export const mediaDuration = ({ file }: { readonly file: string }) =>
  Effect.gen(function* mediaDurationEffect() {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const output = yield* spawner.string(
      ChildProcess.make(
        "ffprobe",
        ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
        { stdin: "ignore" }
      )
    );
    const seconds = Number(output.trim());
    return Number.isFinite(seconds)
      ? seconds
      : yield* Effect.fail(new Error(`ffprobe couldn't read the length of ${file}.`));
  });

/** Lays a song under the silent master and writes the finished video. */
export const swapSong = ({
  master,
  offset,
  outFile,
  song,
}: {
  readonly master: string;
  readonly offset: number;
  readonly outFile: string;
  readonly song: string;
}) =>
  Effect.gen(function* swapSongEffect() {
    const duration = yield* mediaDuration({ file: master });
    yield* runCommand({
      args: [
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-i",
        master,
        "-ss",
        String(offset),
        "-i",
        song,
        "-filter_complex",
        songFilter({ duration }),
        "-map",
        "0:v",
        "-map",
        "[a]",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-t",
        duration.toFixed(2),
        "-movflags",
        "+faststart",
        outFile,
      ],
      command: "ffmpeg",
    });
    return duration;
  });

/**
 * Cuts the finished video into one clip per take, with times from the
 * recording's timeline, into `clipsDir/<nn>-<take>.mp4`.
 */
export const cutClips = ({
  clipsDir,
  logFile,
  specFile,
  video,
}: {
  readonly clipsDir: string;
  readonly logFile: string;
  readonly specFile: string;
  readonly video: string;
}) =>
  Effect.gen(function* cutClipsEffect() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const { spec } = yield* readSpec({ file: specFile });
    const log = yield* readRecordingLog({ file: logFile });
    const recorded = spec.takes.flatMap((take) => {
      const takeLog = log.takes.find((candidate) => candidate.take === take.id);
      return takeLog === undefined ? [] : [{ take, takeLog: withSpecDirections({ take, takeLog }) }];
    });
    const { end, warps } = layOutTakes({ takes: recorded.map(({ takeLog }) => takeLog) });
    const ranges = clipRanges({
      crossfade: CROSSFADE_SECONDS,
      takes: recorded.map(({ take }, index) => ({
        id: take.id,
        outEnd: warps[index]?.outEnd ?? 0,
        outStart: warps[index]?.outStart ?? 0,
        title: take.window.title,
      })),
      total: end + END_CARD_SECONDS,
    });
    yield* fs.makeDirectory(clipsDir, { recursive: true });
    for (const range of ranges) {
      const length = range.end - range.start;
      const fades = clipFades({ length });
      const out = path.join(clipsDir, `${range.id}.mp4`);
      yield* runCommand({
        args: [
          "-nostdin",
          "-v",
          "error",
          "-y",
          "-ss",
          range.start.toFixed(2),
          "-i",
          video,
          "-t",
          length.toFixed(2),
          "-vf",
          fades.video,
          "-af",
          fades.audio,
          "-c:v",
          "libx264",
          "-preset",
          "medium",
          "-crf",
          "18",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-movflags",
          "+faststart",
          out,
        ],
        command: "ffmpeg",
      });
      yield* Console.log(`  ${path.basename(out)}  ${length.toFixed(1)} s  ${range.title}`);
    }
    return ranges;
  });
