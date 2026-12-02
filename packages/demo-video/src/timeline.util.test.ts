import { describe, expect, test } from "bun:test";
import {
  ACTION_LEAD_SECONDS,
  ACTION_SPEED,
  ACTION_TAIL_SECONDS,
  CROSSFADE_SECONDS,
  PACE_SPEED,
} from "./demo.constant.ts";
import type { StepLog, TakeLog } from "./demo.schema.ts";
import { layOutTakes, makeWarp, speedSegments, trimOf, withSpecDirections } from "./timeline.util.ts";

const step = (
  fields: Partial<StepLog> & Pick<StepLog, "at" | "end" | "kind" | "start">
): StepLog => ({
  id: fields.kind,
  ...fields,
});

const speedAt = (segments: ReturnType<typeof speedSegments>, raw: number) =>
  segments.find((segment) => segment.from <= raw && raw < segment.to)?.speed;

describe("speedSegments", () => {
  test("covers the trimmed take with no gaps", () => {
    const segments = speedSegments({
      steps: [
        step({ at: 2, end: 2.5, kind: "say", start: 1.5 }),
        step({ at: 6, end: 6.2, kind: "click", start: 5 }),
      ],
      trimEnd: 9,
      trimStart: 1,
    });
    expect(segments[0]?.from).toBe(1);
    expect(segments.at(-1)?.to).toBe(9);
    for (const [index, segment] of segments.entries()) {
      expect(segment.to).toBeGreaterThan(segment.from);
      const next = segments[index + 1];
      if (next !== undefined) {
        expect(next.from).toBeCloseTo(segment.to, 9);
      }
    }
  });

  test("slows to the action speed around the moment a click lands, and plays the rest at the step's pace", () => {
    const segments = speedSegments({
      steps: [step({ at: 6, end: 6.3, kind: "click", start: 4 })],
      trimEnd: 10,
      trimStart: 0,
    });
    expect(speedAt(segments, 6 - ACTION_LEAD_SECONDS + 0.01)).toBe(ACTION_SPEED);
    expect(speedAt(segments, 6 + ACTION_TAIL_SECONDS - 0.01)).toBe(ACTION_SPEED);
    expect(speedAt(segments, 2)).toBe(PACE_SPEED.normal);
    expect(speedAt(segments, 8)).toBe(PACE_SPEED.normal);
  });

  test("uses the spec's pace, and skips real speed for skipped steps", () => {
    const slow = speedSegments({
      steps: [step({ at: 3, end: 4, kind: "wait", pace: "slow", start: 1 })],
      trimEnd: 5,
      trimStart: 0,
    });
    expect(speedAt(slow, 2)).toBe(PACE_SPEED.slow);
    const skipped = speedSegments({
      steps: [step({ at: 3, end: 4, kind: "click", pace: "skip", start: 1 })],
      trimEnd: 5,
      trimStart: 0,
    });
    expect(speedAt(skipped, 3)).toBe(PACE_SPEED.skip);
  });

  test("plays a terminal prompt's typing normally and the agent's work fast", () => {
    const segments = speedSegments({
      steps: [step({ at: 5, end: 20, kind: "terminal-prompt", start: 1 })],
      trimEnd: 22,
      trimStart: 0,
    });
    expect(speedAt(segments, 3)).toBe(PACE_SPEED.normal);
    expect(speedAt(segments, 12)).toBeGreaterThan(PACE_SPEED.fast);
  });

  test("leaves background steps out of the timing", () => {
    const withBackground = speedSegments({
      steps: [step({ at: 2, background: true, end: 8, kind: "agent-draft", start: 1 })],
      trimEnd: 10,
      trimStart: 0,
    });
    expect(withBackground).toEqual([{ from: 0, speed: PACE_SPEED.normal, to: 10 }]);
  });
});

describe("makeWarp", () => {
  const warp = makeWarp({
    outStart: 10,
    segments: [
      { from: 0, speed: 2, to: 4 },
      { from: 4, speed: 1, to: 6 },
    ],
  });

  test("maps raw time into the cut", () => {
    expect(warp.toOut(0)).toBe(10);
    expect(warp.toOut(4)).toBe(12);
    expect(warp.toOut(6)).toBe(14);
    expect(warp.outEnd).toBe(14);
  });

  test("round-trips between raw time and the cut", () => {
    for (const raw of [0, 1.3, 4, 5.5, 6]) {
      expect(warp.toRaw(warp.toOut(raw))).toBeCloseTo(raw, 9);
    }
  });

  test("clamps outside the take", () => {
    expect(warp.toOut(-3)).toBe(10);
    expect(warp.toOut(99)).toBe(14);
  });
});

describe("layOutTakes", () => {
  const take = (id: string, duration: number): TakeLog => ({
    duration,
    file: `${id}.mp4`,
    steps: [step({ at: 1.5, end: 2, kind: "say", start: 1 })],
    take: id,
  });

  test("starts each take a crossfade before the previous one ends", () => {
    const { end, warps } = layOutTakes({ takes: [take("a", 6), take("b", 8)] });
    const [first, second] = warps;
    expect(first?.outStart).toBe(0);
    expect(second?.outStart).toBeCloseTo((first?.outEnd ?? 0) - CROSSFADE_SECONDS, 9);
    expect(end).toBe(second?.outEnd ?? Number.NaN);
  });

  test("trims a beat before the first step and just before the end", () => {
    const trim = trimOf({ take: take("a", 6) });
    expect(trim.trimStart).toBeCloseTo(0.2, 9);
    expect(trim.trimEnd).toBeCloseTo(5.8, 9);
  });
});

describe("withSpecDirections", () => {
  test("takes pace and camera from the spec, matched by step id", () => {
    const takeLog = {
      duration: 5,
      file: "a.mp4",
      steps: [
        { at: 1, camera: { zoom: 1.6 }, end: 2, id: "apply", kind: "click", pace: "fast" as const, start: 1 },
        { at: 3, end: 4, id: "wait-2", kind: "wait", start: 3 },
      ],
      take: "a",
    };
    const take = {
      id: "a",
      source: "browser" as const,
      steps: [
        { camera: "window" as const, id: "apply", kind: "click" as const, target: { text: "Apply" } },
        { kind: "wait" as const, ms: 100, pace: "slow" as const },
      ],
      window: { app: "Cave", title: "Cave" },
    };
    const [apply, wait] = withSpecDirections({ take, takeLog }).steps;
    expect(apply?.camera).toBe("window");
    expect(apply?.pace).toBeUndefined();
    expect(wait?.pace).toBe("slow");
  });
});
