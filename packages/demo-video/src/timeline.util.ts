import { stepId } from "./recorder.util.ts";
import {
  ACTION_LEAD_SECONDS,
  ACTION_SPEED,
  ACTION_TAIL_SECONDS,
  CROSSFADE_SECONDS,
  PACE_SPEED,
  TERMINAL_WAIT_SPEED,
  TYPING_SPEED,
} from "./demo.constant.ts";
import type { Pace, StepLog, Take, TakeLog } from "./demo.schema.ts";

/** A stretch of raw recording played at one speed. */
export interface SpeedSegment {
  readonly from: number;
  readonly speed: number;
  readonly to: number;
}

/** Raw take time to and from time in the cut, for one take placed at `outStart`. */
export interface Warp {
  readonly outEnd: number;
  readonly outStart: number;
  readonly segments: readonly SpeedSegment[];
  readonly toOut: (raw: number) => number;
  readonly toRaw: (out: number) => number;
}

export interface Interval {
  readonly from: number;
  readonly speed: number;
  readonly to: number;
}

/** Speed for a step's stretch when the spec gives no pace. */
export const defaultSpeed = ({ kind, pace }: { readonly kind: string; readonly pace?: Pace }) => {
  if (pace !== undefined) {
    return PACE_SPEED[pace];
  }
  switch (kind) {
    case "type": {
      return TYPING_SPEED;
    }
    case "agent-draft":
    case "open": {
      return PACE_SPEED.fast;
    }
    default: {
      return PACE_SPEED.normal;
    }
  }
};

/** Steps whose moment of action plays at real speed: a click landing, a message arriving. */
export const hasActionMoment = ({ kind }: { readonly kind: string }) =>
  kind === "click" || kind === "select" || kind === "say" || kind === "agent-say";

/**
 * The stretch each step owns (from the previous step's end to its own end)
 * at its speed, and the real-speed windows around action moments. A terminal
 * prompt plays its typing at normal speed and the wait for the agent fast.
 */
export const stepIntervals = ({
  steps,
  trimEnd,
  trimStart,
}: {
  readonly steps: readonly StepLog[];
  readonly trimEnd: number;
  readonly trimStart: number;
}) => {
  const base: Interval[] = [];
  const windows: Interval[] = [];
  let previousEnd = trimStart;
  for (const step of steps.filter((candidate) => candidate.background !== true)) {
    if (step.kind === "terminal-prompt") {
      const paced = step.pace === undefined ? undefined : PACE_SPEED[step.pace];
      base.push(
        { from: previousEnd, speed: paced ?? PACE_SPEED.normal, to: step.at },
        { from: step.at, speed: paced ?? TERMINAL_WAIT_SPEED, to: step.end }
      );
    } else {
      base.push({ from: previousEnd, speed: defaultSpeed(step), to: step.end });
    }
    if (hasActionMoment(step) && step.pace !== "skip") {
      windows.push({
        from: step.at - ACTION_LEAD_SECONDS,
        speed: Math.min(ACTION_SPEED, defaultSpeed(step)),
        to: step.at + ACTION_TAIL_SECONDS,
      });
    }
    previousEnd = Math.max(previousEnd, step.end);
  }
  base.push({ from: previousEnd, speed: PACE_SPEED.normal, to: trimEnd });
  return { base, windows };
};

/** Cuts [trimStart, trimEnd] at every interval edge; windows win over step stretches; equal neighbours merge. */
export const mergeIntervals = ({
  base,
  trimEnd,
  trimStart,
  windows,
}: {
  readonly base: readonly Interval[];
  readonly trimEnd: number;
  readonly trimStart: number;
  readonly windows: readonly Interval[];
}): readonly SpeedSegment[] => {
  const inside = (edge: number) => edge > trimStart && edge < trimEnd;
  const edges = [
    ...new Set([
      trimStart,
      trimEnd,
      ...[...base, ...windows].flatMap(({ from, to }) => [from, to]).filter(inside),
    ]),
  ].toSorted((a, b) => a - b);
  const covers = (middle: number) => (candidate: Interval) =>
    candidate.from <= middle && middle < candidate.to;
  const segments: SpeedSegment[] = [];
  for (const [index, from] of edges.entries()) {
    const to = edges[index + 1];
    if (to === undefined || to - from < 1e-6) {
      continue;
    }
    const middle = (from + to) / 2;
    const speed =
      windows.find(covers(middle))?.speed ??
      base.findLast(covers(middle))?.speed ??
      PACE_SPEED.normal;
    const last = segments.at(-1);
    if (
      last !== undefined &&
      Math.abs(last.speed - speed) < 1e-9 &&
      Math.abs(last.to - from) < 1e-9
    ) {
      segments[segments.length - 1] = { ...last, to };
    } else {
      segments.push({ from, speed, to });
    }
  }
  return segments;
};

/**
 * The stretches of one take and how fast each plays, covering
 * [trimStart, trimEnd]. Around each action moment the take plays at real speed.
 */
export const speedSegments = (input: {
  readonly steps: readonly StepLog[];
  readonly trimEnd: number;
  readonly trimStart: number;
}): readonly SpeedSegment[] => mergeIntervals({ ...input, ...stepIntervals(input) });

/** Maps raw take time to time in the cut and back, for a take that starts at `outStart`. */
export const makeWarp = ({
  outStart,
  segments,
}: {
  readonly outStart: number;
  readonly segments: readonly SpeedSegment[];
}): Warp => {
  const outEdges = [outStart];
  for (const segment of segments) {
    outEdges.push((outEdges.at(-1) ?? outStart) + (segment.to - segment.from) / segment.speed);
  }
  const [first] = segments;
  const last = segments.at(-1);
  const outEnd = outEdges.at(-1) ?? outStart;
  const toOut = (raw: number) => {
    if (first === undefined || last === undefined) {
      return outStart;
    }
    const clamped = Math.min(Math.max(raw, first.from), last.to);
    for (const [index, segment] of segments.entries()) {
      if (clamped <= segment.to) {
        return (outEdges[index] ?? outStart) + (clamped - segment.from) / segment.speed;
      }
    }
    return outEnd;
  };
  const toRaw = (out: number) => {
    if (first === undefined || last === undefined) {
      return 0;
    }
    for (const [index, segment] of segments.entries()) {
      const end = outEdges[index + 1] ?? outEnd;
      if (out <= end) {
        return segment.from + Math.max(0, out - (outEdges[index] ?? outStart)) * segment.speed;
      }
    }
    return last.to;
  };
  return { outEnd, outStart, segments, toOut, toRaw };
};

/** Where to cut a take: a beat before its first step, and just before the recording ends. */
export const trimOf = ({ take }: { readonly take: TakeLog }) => {
  const first = take.steps.find((step) => step.background !== true);
  const trimStart = Math.max(0, (first?.start ?? 0) - 0.8);
  const trimEnd = Math.max(trimStart + 0.5, take.duration - 0.2);
  return { trimEnd, trimStart };
};

/**
 * Lays the takes end to end: each one starts a crossfade's length before the
 * previous one ends.
 */
export const layOutTakes = ({ takes }: { readonly takes: readonly TakeLog[] }) => {
  const warps: Warp[] = [];
  let outStart = 0;
  for (const take of takes) {
    const segments = speedSegments({ steps: take.steps, ...trimOf({ take }) });
    const warp = makeWarp({ outStart, segments });
    warps.push(warp);
    outStart = warp.outEnd - CROSSFADE_SECONDS;
  }
  const end = warps.at(-1)?.outEnd ?? 0;
  return { end, warps };
};

/**
 * A take's log with each step's `pace` and `camera` taken from the spec as it
 * is now, matched by step id, so editing them in the spec and rendering again
 * works without re-recording.
 */
export const withSpecDirections = ({
  take,
  takeLog,
}: {
  readonly take: Take;
  readonly takeLog: TakeLog;
}): TakeLog => {
  const directions = new Map(
    take.steps.map((step, index) => [stepId({ index, step }), step] as const)
  );
  return {
    ...takeLog,
    steps: takeLog.steps.map((logged) => {
      const step = directions.get(logged.id);
      if (step === undefined) {
        return logged;
      }
      const { camera: _camera, pace: _pace, ...rest } = logged;
      return {
        ...rest,
        ...(step.camera === undefined ? {} : { camera: step.camera }),
        ...(step.pace === undefined ? {} : { pace: step.pace }),
      };
    }),
  };
};
