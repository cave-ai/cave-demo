import { describe, expect, test } from "bun:test";
import { evaluatePieces } from "./expression.test-util.ts";
import { CONTENT_X, CONTENT_Y, END_CARD_SECONDS } from "./demo.constant.ts";
import { renderPlan, retimeExpression, stillChain, takeChain } from "./render-graph.util.ts";
import type { RenderTake } from "./render-graph.util.ts";

const evaluate = (expression: string, time: number) =>
  evaluatePieces({ expression, value: time, variable: "T" });

const take = (overrides: Partial<RenderTake> = {}): RenderTake => ({
  desktop: "desktop.svg",
  file: "a.mp4",
  outEnd: 6,
  outStart: 0,
  segments: [
    { from: 1, speed: 2, to: 5 },
    { from: 5, speed: 1, to: 9 },
  ],
  source: "browser",
  ...overrides,
});

describe("retimeExpression", () => {
  test("maps raw time onto the cut through each speed", () => {
    const expression = retimeExpression({ segments: take().segments });
    expect(evaluate(expression, 1)).toBeCloseTo(0);
    expect(evaluate(expression, 3)).toBeCloseTo(1);
    expect(evaluate(expression, 5)).toBeCloseTo(2);
    expect(evaluate(expression, 7)).toBeCloseTo(4);
  });

  test("leaves no frame between two pieces", () => {
    const expression = retimeExpression({ segments: take().segments });
    for (let time = 1; time <= 9; time += 1 / 30) {
      expect(evaluate(expression, time)).toBeGreaterThanOrEqual(0);
    }
    expect(evaluate(expression, 5 - 1e-9)).toBeCloseTo(2);
    expect(evaluate(expression, 5)).toBeCloseTo(2);
  });

  test("is zero with no segments", () => {
    expect(retimeExpression({ segments: [] })).toBe("0");
  });
});

describe("takeChain", () => {
  test("trims to the segments and retimes in one setpts", () => {
    const [chain] = takeChain({ index: 0, take: take() });
    expect(chain).toContain("trim=start=1.0000:end=9.0000");
    expect(chain?.match(/setpts='/gu)).toHaveLength(1);
    expect(chain).toContain("trim=duration=6.0000");
    expect(chain).not.toContain("crop=");
  });

  test("crops the terminal page's own title strip", () => {
    const [chain] = takeChain({ index: 1, take: take({ source: "terminal" }) });
    expect(chain).toContain("crop=");
    expect(chain).toContain("[t1c]");
  });
});

describe("stillChain", () => {
  test("decodes a still once and repeats it for the duration", () => {
    expect(stillChain({ duration: 2, format: "rgba", index: 4, label: "d" })).toBe(
      "[4:v]format=rgba,loop=loop=59:size=1:start=0,settb=1/30,setpts=N,fps=30[d]"
    );
  });
});

describe("renderPlan", () => {
  const camera = { x: "0", y: "0", z: "1" };
  const takes = [take(), take({ file: "b.mp4", outEnd: 11, outStart: 5.55 })];
  const plan = renderPlan({ camera, endCard: "end.svg", mask: "mask.svg", takes });

  test("takes inputs: videos, then desktops, then masks, then the end card", () => {
    const files = plan.inputs.filter((_, index) => plan.inputs[index - 1] === "-i");
    expect(files).toEqual([
      "a.mp4",
      "b.mp4",
      "desktop.svg",
      "desktop.svg",
      "mask.svg",
      "mask.svg",
      "end.svg",
    ]);
  });

  test("puts each take in its window and crossfades at the next take's start", () => {
    expect(plan.filter).toContain(`overlay=x=${CONTENT_X}:y=${CONTENT_Y}`);
    expect(plan.filter).toContain("[t0][t1]xfade=transition=fade:duration=0.45:offset=5.5500[x1]");
    expect(plan.filter).toContain("[x1]zoompan=");
  });

  test("ends with the end card", () => {
    expect(plan.filter).toContain("[6:v]format=rgba");
    expect(plan.output).toBe("v");
    expect(plan.total).toBeCloseTo(11 + END_CARD_SECONDS);
  });
});
