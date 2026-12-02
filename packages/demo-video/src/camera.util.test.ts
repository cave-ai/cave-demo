import { describe, expect, test } from "bun:test";
import { evaluatePieces } from "./expression.test-util.ts";
import {
  appViewOf,
  windowTarget,
  centreInApp,
  cameraKeysForTake,
  cameraPath,
  cropOf,
  followTarget,
  gaussianSmooth,
  piecewiseExpression,
  targetAt,
  targetForStep,
  toDesktopFrame,
  wideTarget,
  zoompanExpressions,
} from "./camera.util.ts";
import {
  APP_HEIGHT,
  APP_WIDTH,
  CAMERA_LEAD_SECONDS,
  CONTENT_X,
  CONTENT_Y,
  DESKTOP_HEIGHT,
  DESKTOP_WIDTH,
  FOLLOW_MAX_ZOOM,
  FOLLOW_MIN_ZOOM,
} from "./demo.constant.ts";
import type { StepLog } from "./demo.schema.ts";
import { makeWarp } from "./timeline.util.ts";

const box = { h: 40, w: 300, x: 500, y: 300 };
const stepLog = (fields: Partial<StepLog>): StepLog => ({
  at: 1,
  end: 1.5,
  id: "s",
  kind: "click",
  start: 1,
  ...fields,
});

describe("followTarget", () => {
  test("zooms within limits and centres on the element", () => {
    const target = followTarget({ box });
    expect(target.zoom).toBeGreaterThanOrEqual(FOLLOW_MIN_ZOOM);
    expect(target.zoom).toBeLessThanOrEqual(FOLLOW_MAX_ZOOM);
    expect(target.x).toBe(650);
    expect(target.y).toBe(320);
  });

  test("keeps the view inside the app window near its edges", () => {
    const target = followTarget({ box: { h: 20, w: 40, x: 1400, y: 790 } });
    expect(target.x + APP_WIDTH / target.zoom / 2).toBeLessThanOrEqual(APP_WIDTH + 1e-9);
    expect(target.y + APP_HEIGHT / target.zoom / 2).toBeLessThanOrEqual(APP_HEIGHT + 1e-9);
  });
});

describe("targetForStep", () => {
  const previous = { x: 100, y: 100, zoom: 1.5 };

  test("follows a click's element by default", () => {
    expect(targetForStep({ previous, step: stepLog({ box }) })).toEqual(followTarget({ box }));
  });

  test("holds when a step has no element", () => {
    expect(targetForStep({ previous, step: stepLog({}) })).toEqual(previous);
  });

  test("honours wide, hold and an explicit zoom", () => {
    expect(targetForStep({ previous, step: stepLog({ box, camera: "wide" }) })).toEqual(
      wideTarget()
    );
    expect(targetForStep({ previous, step: stepLog({ box, camera: "hold" }) })).toEqual(previous);
    const fixed = targetForStep({
      previous,
      step: stepLog({ camera: { at: { x: 720, y: 400 }, zoom: 1.3 } }),
    });
    expect(fixed).toEqual({ x: 720, y: 400, zoom: 1.3 });
  });

  test("goes wide when the page changes", () => {
    expect(targetForStep({ previous, step: stepLog({ kind: "open" }) })).toEqual(wideTarget());
  });
});

describe("cameraKeysForTake", () => {
  test("starts wide and arrives a beat before each step", () => {
    const warp = makeWarp({ outStart: 5, segments: [{ from: 0, speed: 1, to: 10 }] });
    const keys = cameraKeysForTake({ steps: [stepLog({ box, start: 4 })], warp });
    expect(keys[0]).toEqual({ t: 5, target: wideTarget() });
    expect(keys[1]?.t).toBeCloseTo(5 + 4 - CAMERA_LEAD_SECONDS, 9);
    expect(targetAt({ keys, t: 100 })).toEqual(followTarget({ box }));
  });
});

describe("toDesktopFrame", () => {
  test("shows the whole desktop at zoom 1", () => {
    expect(toDesktopFrame(wideTarget())).toEqual({
      cx: DESKTOP_WIDTH / 2,
      cy: DESKTOP_HEIGHT / 2,
      zoom: 1,
    });
  });

  test("is continuous as the zoom leaves 1", () => {
    const at = { x: 100, y: 100 };
    const a = toDesktopFrame({ ...at, zoom: 1 });
    const b = toDesktopFrame({ ...at, zoom: 1.001 });
    expect(Math.abs(b.cx - a.cx)).toBeLessThan(0.01);
    expect(Math.abs(b.zoom - a.zoom)).toBeLessThan(0.01);
  });

  test("centres on the point once zoomed in", () => {
    const frame = toDesktopFrame({ x: 100, y: 200, zoom: 1.5 });
    expect(frame.cx).toBe(CONTENT_X + 200);
    expect(frame.cy).toBe(CONTENT_Y + 400);
  });
});

describe("gaussianSmooth", () => {
  test("leaves a constant alone and keeps the step's midpoint", () => {
    expect(gaussianSmooth({ sigma: 3, values: [2, 2, 2, 2] })).toEqual([2, 2, 2, 2]);
    const steps = Array.from({ length: 41 }, (_, index) => (index < 20 ? 0 : 1));
    const smooth = gaussianSmooth({ sigma: 4, values: steps });
    expect(smooth[0]).toBeCloseTo(0, 6);
    expect(smooth[40]).toBeCloseTo(1, 6);
    expect(smooth[19]).toBeGreaterThan(0.3);
    expect(smooth[20]).toBeLessThan(0.7);
  });
});

describe("cameraPath", () => {
  test("moves gradually between keys instead of jumping", () => {
    const keys = [
      { t: 0, target: wideTarget() },
      { t: 1, target: { x: 300, y: 300, zoom: 1.6 } },
    ];
    const path = cameraPath({ fps: 30, frames: 60, keys, smoothSeconds: 0.42 });
    const steps = path
      .slice(1)
      .map((frame, index) => Math.abs(frame.zoom - (path[index]?.zoom ?? 0)));
    expect(Math.max(...steps)).toBeLessThan(0.1);
    expect(path[0]?.zoom).toBeLessThan(1.01);
    expect(path.at(-1)?.zoom).toBeGreaterThan(1.8);
  });
});

describe("cropOf", () => {
  test("keeps the crop on the desktop", () => {
    const crop = cropOf({ cx: 0, cy: DESKTOP_HEIGHT, zoom: 2 });
    expect(crop.x).toBe(0);
    expect(crop.y).toBe(DESKTOP_HEIGHT / 2);
  });
});

describe("piecewiseExpression", () => {
  test("interpolates linearly and holds after the last sample", () => {
    const expression = piecewiseExpression({
      samples: [
        { t: 0, v: 1 },
        { t: 2, v: 3 },
      ],
    });
    expect(expression).toContain("gte(on,2.0000)*3.0000");
  });

  test("samples the path for zoompan", () => {
    const path = Array.from({ length: 10 }, () => ({
      cx: DESKTOP_WIDTH / 2,
      cy: DESKTOP_HEIGHT / 2,
      zoom: 1,
    }));
    const expressions = zoompanExpressions({ every: 3, path });
    // frames 0, 3, 6 and 9 are sampled: three linear pieces, then a hold
    expect(expressions.z.split("lt(on,").length - 1).toBe(3);
  });

  test("covers every frame exactly once, so the camera never drops to the wide shot", () => {
    const samples = [
      { t: 0, v: 1 },
      { t: 3, v: 1.3 },
      { t: 6, v: 1.6 },
      { t: 9, v: 1.6 },
    ];
    const expression = piecewiseExpression({ samples });
    for (let frame = 0; frame <= 12; frame += 1) {
      expect(evaluatePieces({ expression, value: frame, variable: "on" })).toBeGreaterThanOrEqual(1);
    }
    expect(evaluatePieces({ expression, value: 4.5, variable: "on" })).toBeCloseTo(1.45);
  });
});

describe("framing", () => {
  const contains = (outer: { h: number; w: number; x: number; y: number }, inner: typeof outer) =>
    inner.x >= outer.x - 0.5 &&
    inner.y >= outer.y - 0.5 &&
    inner.x + inner.w <= outer.x + outer.w + 0.5 &&
    inner.y + inner.h <= outer.y + outer.h + 0.5;

  test("keeps a wide element, like the composer, whole in shot", () => {
    const composer = { h: 110, w: 1140, x: 250, y: 680 };
    expect(contains(appViewOf(followTarget({ box: composer })), composer)).toBe(true);
  });

  test("keeps small elements in shot wherever they are", () => {
    for (const box of [
      { h: 24, w: 24, x: 4, y: 4 },
      { h: 30, w: 80, x: 1350, y: 770 },
      { h: 300, w: 260, x: 1160, y: 200 },
    ]) {
      expect(contains(appViewOf(followTarget({ box })), box)).toBe(true);
    }
  });

  test("never shows the desktop beside the window once zoomed past it", () => {
    const window = { h: 810, w: 1440, x: 0, y: 0 };
    for (const zoom of [1.25, 1.35, 1.45]) {
      for (const x of [0, 720, 1440]) {
        const target = { ...centreInApp({ x, y: 405, zoom }), zoom };
        const view = appViewOf(target);
        expect(view.x).toBeGreaterThanOrEqual(window.x - 0.5);
        expect(view.x + view.w).toBeLessThanOrEqual(window.w + 0.5);
      }
    }
  });
});

describe("window hint", () => {
  test("fills the frame with the whole window", () => {
    const view = appViewOf(windowTarget());
    expect(view.x).toBeCloseTo(0, 0);
    expect(view.w).toBeCloseTo(1440, 0);
    expect(view.h).toBeCloseTo(810, 0);
  });
});
