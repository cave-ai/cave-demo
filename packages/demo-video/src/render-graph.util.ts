import {
  CONTENT_HEIGHT,
  CONTENT_WIDTH,
  CONTENT_X,
  CONTENT_Y,
  CROSSFADE_SECONDS,
  END_CARD_FADE_SECONDS,
  END_CARD_SECONDS,
  FPS,
  OUTPUT_HEIGHT,
  OUTPUT_WIDTH,
  TERMINAL_BACKGROUND,
  TERMINAL_TOP_CROP,
} from "./demo.constant.ts";
import type { SpeedSegment } from "./timeline.util.ts";

/** One take as the renderer needs it: its file, how it is cut, and its desktop. */
export interface RenderTake {
  readonly desktop: string;
  readonly file: string;
  readonly outEnd: number;
  readonly outStart: number;
  readonly segments: readonly SpeedSegment[];
  readonly source: "browser" | "terminal";
}

/** The ffmpeg arguments (inputs) and filter graph for a render. */
export interface RenderPlan {
  readonly filter: string;
  readonly inputs: readonly string[];
  readonly output: string;
  readonly total: number;
}

const seconds = (value: number) => value.toFixed(4);

/** A still image (an SVG) as an input: decoded once, then repeated by {@link stillChain}. */
export const stillInput = ({ file }: { readonly file: string }) => ["-i", file];

/**
 * Repeats input `index`'s single frame for `duration` seconds at 30 fps. The
 * `loop` filter reuses the decoded frame, where `-loop 1` would rasterize the
 * SVG again for every frame.
 */
export const stillChain = ({
  duration,
  format,
  index,
  label,
}: {
  readonly duration: number;
  readonly format: string;
  readonly index: number;
  readonly label: string;
}) => {
  const frames = Math.max(1, Math.ceil(duration * FPS));
  return `[${index}:v]format=${format},loop=loop=${frames - 1}:size=1:start=0,settb=1/${FPS},setpts=N,fps=${FPS}[${label}]`;
};

/**
 * Time in the cut (from the take's start) as a function of raw time `T`:
 * piecewise linear through the speed segments, so one `setpts` replays the
 * take at every speed without splitting the stream.
 */
export const retimeExpression = ({ segments }: { readonly segments: readonly SpeedSegment[] }) => {
  if (segments.length === 0) {
    return "0";
  }
  const terms: string[] = [];
  let out = 0;
  for (const [index, segment] of segments.entries()) {
    const isLast = index === segments.length - 1;
    // Pieces meet exactly (the same boundary string ends one and starts the
    // next), so no frame falls between two pieces and gets time 0.
    const range = isLast
      ? `gte(T,${seconds(segment.from)})`
      : `gte(T,${seconds(segment.from)})*lt(T,${seconds(segment.to)})`;
    terms.push(`${range}*(${seconds(out)}+(T-${seconds(segment.from)})/${segment.speed})`);
    out += (segment.to - segment.from) / segment.speed;
  }
  return terms.join("+");
};

/** One take trimmed, replayed at its speeds, at a constant 30 fps, ready to mask. */
export const takeChain = ({
  index,
  take,
}: {
  readonly index: number;
  readonly take: RenderTake;
}) => {
  const width = CONTENT_WIDTH;
  const height = CONTENT_HEIGHT;
  const [first] = take.segments;
  const last = take.segments.at(-1);
  const duration = take.outEnd - take.outStart;
  const terminal =
    take.source === "terminal"
      ? `,crop=${width}:${height - TERMINAL_TOP_CROP}:0:${TERMINAL_TOP_CROP},pad=${width}:${height}:0:0:color=${TERMINAL_BACKGROUND.replace("#", "0x")}`
      : "";
  return [
    `[${index}:v]scale=${width}:${height},setsar=1,trim=start=${seconds(first?.from ?? 0)}:end=${seconds(last?.to ?? 0)},setpts='(${retimeExpression({ segments: take.segments })})/TB',fps=${FPS},trim=duration=${seconds(duration)},setpts=PTS-STARTPTS${terminal},format=rgba[t${index}c]`,
  ];
};

/**
 * The full graph: each take cut and sped up, masked into its window on its
 * desktop, crossfaded into the next, then the camera (zoompan) over the
 * desktop, then the end card faded in.
 */
export const renderPlan = ({
  camera,
  endCard,
  mask,
  takes,
}: {
  readonly camera: { readonly x: string; readonly y: string; readonly z: string };
  readonly endCard: string;
  readonly mask: string;
  readonly takes: readonly RenderTake[];
}): RenderPlan => {
  const count = takes.length;
  const end = takes.at(-1)?.outEnd ?? 0;
  const inputs = [
    ...takes.flatMap((take) => ["-i", take.file]),
    ...takes.flatMap((take) => stillInput({ file: take.desktop })),
    ...takes.flatMap(() => stillInput({ file: mask })),
    ...stillInput({ file: endCard }),
  ];
  const chains = takes.flatMap((take, index) => [
    ...takeChain({ index, take }),
    stillChain({
      duration: take.outEnd - take.outStart,
      format: "gray",
      index: count * 2 + index,
      label: `t${index}m`,
    }),
    `[t${index}c][t${index}m]alphamerge[t${index}a]`,
    stillChain({
      duration: take.outEnd - take.outStart,
      format: "rgba",
      index: count + index,
      label: `t${index}d`,
    }),
    `[t${index}d][t${index}a]overlay=x=${CONTENT_X}:y=${CONTENT_Y}:shortest=1,fps=${FPS},format=yuv420p,setsar=1[t${index}]`,
  ]);
  const fades: string[] = [];
  let previous = "t0";
  for (const [index, take] of takes.entries()) {
    if (index === 0) {
      continue;
    }
    const label = `x${index}`;
    fades.push(
      `[${previous}][t${index}]xfade=transition=fade:duration=${CROSSFADE_SECONDS}:offset=${seconds(take.outStart)}[${label}]`
    );
    previous = label;
  }
  const endIndex = count * 3;
  const tail = [
    `[${previous}]zoompan=z='${camera.z}':x='${camera.x}':y='${camera.y}':d=1:s=${OUTPUT_WIDTH}x${OUTPUT_HEIGHT}:fps=${FPS},setsar=1,tpad=stop_mode=clone:stop_duration=${END_CARD_FADE_SECONDS}[cam]`,
    stillChain({ duration: END_CARD_SECONDS, format: "rgba", index: endIndex, label: "endstill" }),
    `[endstill]scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT},format=yuv420p,setsar=1[endcard]`,
    `[cam][endcard]xfade=transition=fade:duration=${END_CARD_FADE_SECONDS}:offset=${seconds(end)},format=yuv420p[v]`,
  ];
  return {
    filter: [...chains, ...fades, ...tail].join(";\n"),
    inputs,
    output: "v",
    total: end + END_CARD_SECONDS,
  };
};
