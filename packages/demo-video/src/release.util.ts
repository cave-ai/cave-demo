import type { RecordingLog, ReleaseStill } from "./demo.schema.ts";

/** The raw recordings are the 1440 × 810 app window at twice its size. */
const RECORD_SCALE = 2;

/** Formats seconds as a WebVTT timestamp, `hh:mm:ss.mmm`. */
export const vttTime = ({ seconds }: { readonly seconds: number }) => {
  const ms = Math.round(seconds * 1000);
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
};

/**
 * Captions for a demo video: it has no speech, so they say what the music
 * does, with the fade over the last few seconds.
 */
export const musicCaptions = ({
  duration,
  fadeSeconds,
}: {
  readonly duration: number;
  readonly fadeSeconds: number;
}) => {
  const fadeAt = Math.max(0, duration - fadeSeconds);
  return [
    "WEBVTT",
    "",
    `${vttTime({ seconds: 0 })} --> ${vttTime({ seconds: fadeAt })}`,
    "[Mellow instrumental music, no speech]",
    "",
    `${vttTime({ seconds: fadeAt })} --> ${vttTime({ seconds: duration })}`,
    "[Music fades out]",
    "",
  ].join("\n");
};

/**
 * Where in its take's raw recording a still is: the end of its step (found by
 * id or index), plus `after`. Undefined when the log has no such take or step.
 */
export const stillSeconds = ({
  log,
  still,
}: {
  readonly log: RecordingLog;
  readonly still: ReleaseStill;
}) => {
  const take = log.takes.find((each) => each.take === still.take);
  const step =
    typeof still.step === "number"
      ? take?.steps[still.step]
      : take?.steps.find((each) => each.id === still.step);
  if (take === undefined || step === undefined) {
    return undefined;
  }
  return Math.min(Math.max(0, step.end + (still.after ?? 0)), take.duration - 0.1);
};

/** The ffmpeg filter for a still: crop to the part asked for, then scale to the page's width. */
export const stillFilter = ({
  still,
  width,
}: {
  readonly still: ReleaseStill;
  readonly width: number;
}) => {
  const { crop } = still;
  const cropped =
    crop === undefined
      ? ""
      : `crop=${crop.w * RECORD_SCALE}:${crop.h * RECORD_SCALE}:${crop.x * RECORD_SCALE}:${crop.y * RECORD_SCALE},`;
  return `${cropped}scale=${width}:-2:flags=lanczos`;
};
