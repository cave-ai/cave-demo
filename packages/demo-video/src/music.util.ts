import { END_CARD_SECONDS } from "./demo.constant.ts";

const FADE_IN_SECONDS = 0.6;
/** The song fades out across the end card. */
const FADE_OUT_SECONDS = END_CARD_SECONDS - 0.1;
const CLIP_FADE_IN_SECONDS = 0.25;
const CLIP_FADE_OUT_SECONDS = 0.4;

const fixed = (value: number) => value.toFixed(2);

/**
 * The audio graph that lays a song under the silent master: padded or cut to
 * the video's length, faded in and out, and loudness-normalised.
 */
export const songFilter = ({ duration }: { readonly duration: number }) =>
  [
    `[1:a]apad,atrim=0:${fixed(duration)},asetpts=PTS-STARTPTS`,
    `afade=t=in:d=${FADE_IN_SECONDS}`,
    `afade=t=out:st=${fixed(Math.max(0, duration - FADE_OUT_SECONDS))}:d=${fixed(FADE_OUT_SECONDS)}`,
    "loudnorm=I=-18:TP=-2:LRA=11,aresample=48000[a]",
  ].join(",");

/** One shareable clip: a take's stretch of the finished video. */
export interface ClipRange {
  readonly end: number;
  readonly id: string;
  readonly start: number;
  readonly title: string;
}

/**
 * One clip per take, cut at the middle of each crossfade so neighbouring clips
 * don't repeat each other; the last clip keeps the end card.
 */
export const clipRanges = ({
  crossfade,
  takes,
  total,
}: {
  readonly crossfade: number;
  readonly takes: readonly {
    readonly id: string;
    readonly outEnd: number;
    readonly outStart: number;
    readonly title: string;
  }[];
  readonly total: number;
}): readonly ClipRange[] =>
  takes.map((take, index) => {
    const isFirst = index === 0;
    const isLast = index === takes.length - 1;
    return {
      end: isLast ? total : take.outEnd - crossfade / 2,
      id: `${String(index + 1).padStart(2, "0")}-${take.id}`,
      start: isFirst ? 0 : take.outStart + crossfade / 2,
      title: take.title,
    };
  });

/** ffmpeg filters that fade a clip in and out, for its video and its audio. */
export const clipFades = ({ length }: { readonly length: number }) => {
  const outStart = fixed(Math.max(0, length - CLIP_FADE_OUT_SECONDS));
  return {
    audio: `afade=t=in:d=${CLIP_FADE_IN_SECONDS},afade=t=out:st=${outStart}:d=${CLIP_FADE_OUT_SECONDS}`,
    video: `fade=t=in:d=${CLIP_FADE_IN_SECONDS},fade=t=out:st=${outStart}:d=${CLIP_FADE_OUT_SECONDS}`,
  };
};
