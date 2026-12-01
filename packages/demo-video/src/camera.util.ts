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
  RECORD_SCALE,
} from "./demo.constant.ts";
import type { Box, CameraHint, StepLog } from "./demo.schema.ts";
import type { Warp } from "./timeline.util.ts";

/** Where the camera looks: a zoom and a point on the 1440 × 810 app window (zoom 1 shows the whole desktop). */
export interface CameraTarget {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

/** A target taking effect at a time in the cut. */
export interface CameraKey {
  readonly t: number;
  readonly target: CameraTarget;
}

/** Framing on the desktop: zoom over the full desktop and the centre point in desktop pixels. */
export interface DesktopFrame {
  readonly cx: number;
  readonly cy: number;
  readonly zoom: number;
}

const clamp = ({
  max,
  min,
  value,
}: {
  readonly max: number;
  readonly min: number;
  readonly value: number;
}) => Math.min(max, Math.max(min, value));

/** Keeps a view of the given zoom inside the app window. */
export const centreInApp = ({ x, y, zoom }: CameraTarget) => {
  const halfWidth = APP_WIDTH / zoom / 2;
  const halfHeight = APP_HEIGHT / zoom / 2;
  return {
    x: clamp({ max: APP_WIDTH - halfWidth, min: halfWidth, value: x }),
    y: clamp({ max: APP_HEIGHT - halfHeight, min: halfHeight, value: y }),
  };
};

/** 0→1 with zero slope and curvature at both ends. */
export const smootherStep = ({ x }: { readonly x: number }) => x * x * x * (x * (6 * x - 15) + 10);

const fmt = (value: number) => (Math.abs(value) < 1e-9 ? "0" : value.toFixed(4));

/** The whole desktop. */
export const wideTarget = (): CameraTarget => ({ x: APP_WIDTH / 2, y: APP_HEIGHT / 2, zoom: 1 });

/**
 * A zoom that makes the element comfortably large without losing its
 * surroundings, centred on it but kept inside the app window.
 */
export const followTarget = ({ box }: { readonly box: Box }): CameraTarget => {
  const zoom = clamp({
    max: FOLLOW_MAX_ZOOM,
    min: FOLLOW_MIN_ZOOM,
    value: Math.min((APP_WIDTH * 0.5) / (box.w + 60), (APP_HEIGHT * 0.5) / (box.h + 60)),
  });
  return { ...centreInApp({ x: box.x + box.w / 2, y: box.y + box.h / 2, zoom }), zoom };
};

/** What a step does with the camera when the spec doesn't say. */
export const defaultCameraHint = ({ kind }: { readonly kind: string }): CameraHint => {
  switch (kind) {
    case "click":
    case "type":
    case "scroll":
    case "say":
    case "agent-say": {
      return "follow";
    }
    case "open":
    case "terminal-prompt": {
      return "wide";
    }
    default: {
      return "hold";
    }
  }
};

/** The camera target a step asks for, given where the camera was. */
export const targetForStep = ({
  previous,
  step,
}: {
  readonly previous: CameraTarget;
  readonly step: StepLog;
}): CameraTarget => {
  const hint = step.camera ?? defaultCameraHint(step);
  if (hint === "wide") {
    return wideTarget();
  }
  if (hint === "hold") {
    return previous;
  }
  if (hint === "follow") {
    return step.box === undefined ? previous : followTarget({ box: step.box });
  }
  const at =
    hint.at ??
    (step.box === undefined
      ? { x: previous.x, y: previous.y }
      : { x: step.box.x + step.box.w / 2, y: step.box.y + step.box.h / 2 });
  return { ...centreInApp({ ...at, zoom: hint.zoom }), zoom: hint.zoom };
};

/**
 * Camera keys for one take: wide at its start, then each step's target from
 * a moment before the step starts (so the camera arrives as it happens).
 */
export const cameraKeysForTake = ({
  steps,
  warp,
}: {
  readonly steps: readonly StepLog[];
  readonly warp: Warp;
}): readonly CameraKey[] => {
  const keys: CameraKey[] = [{ t: warp.outStart, target: wideTarget() }];
  let previous = wideTarget();
  for (const step of steps) {
    if (step.background === true) {
      continue;
    }
    const target = targetForStep({ previous, step });
    previous = target;
    const t = Math.max(warp.outStart, warp.toOut(step.start) - CAMERA_LEAD_SECONDS);
    keys.push({ t, target });
  }
  return keys.toSorted((a, b) => a.t - b.t);
};

/** The target in effect at time t: the last key at or before it. */
export const targetAt = ({
  keys,
  t,
}: {
  readonly keys: readonly CameraKey[];
  readonly t: number;
}) => {
  let current = keys[0]?.target ?? wideTarget();
  for (const key of keys) {
    if (key.t > t) {
      break;
    }
    current = key.target;
  }
  return current;
};

/**
 * Maps an app-space target onto the desktop. Continuous at zoom 1: the frame
 * eases from the desktop's centre onto the point as the zoom grows, so a zoom
 * never starts with a jump. App zoom scales up because the app window fills
 * only part of the desktop.
 */
export const toDesktopFrame = ({ x, y, zoom }: CameraTarget): DesktopFrame => {
  const blend = smootherStep({ x: clamp({ max: 1, min: 0, value: (zoom - 1) / 0.35 }) });
  const pointX = CONTENT_X + x * RECORD_SCALE;
  const pointY = CONTENT_Y + y * RECORD_SCALE;
  return {
    cx: DESKTOP_WIDTH / 2 + (pointX - DESKTOP_WIDTH / 2) * blend,
    cy: DESKTOP_HEIGHT / 2 + (pointY - DESKTOP_HEIGHT / 2) * blend,
    zoom: 1 + (zoom - 1) * 1.55,
  };
};

/** Gaussian smoothing with the ends held, so a still camera stays still. */
export const gaussianSmooth = ({
  sigma,
  values,
}: {
  readonly sigma: number;
  readonly values: readonly number[];
}): readonly number[] => {
  if (sigma <= 0 || values.length === 0) {
    return values;
  }
  const radius = Math.ceil(3 * sigma);
  const weights = Array.from({ length: 2 * radius + 1 }, (_, index) =>
    Math.exp(-((index - radius) ** 2) / (2 * sigma * sigma))
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const last = values.length - 1;
  return values.map((_, index) => {
    let sum = 0;
    for (let offset = -radius; offset <= radius; offset += 1) {
      const value = values[clamp({ max: last, min: 0, value: index + offset })] ?? 0;
      sum += value * (weights[offset + radius] ?? 0);
    }
    return sum / total;
  });
};

/**
 * The camera, frame by frame: each frame's target mapped onto the desktop,
 * then smoothed in time (zoom on a log scale, so zooming in and out feel
 * alike).
 */
export const cameraPath = ({
  fps,
  frames,
  keys,
  smoothSeconds,
}: {
  readonly fps: number;
  readonly frames: number;
  readonly keys: readonly CameraKey[];
  readonly smoothSeconds: number;
}): readonly DesktopFrame[] => {
  const raw = Array.from({ length: frames }, (_, frame) =>
    toDesktopFrame(targetAt({ keys, t: frame / fps }))
  );
  const sigma = smoothSeconds * fps;
  const logZoom = gaussianSmooth({ sigma, values: raw.map((frame) => Math.log(frame.zoom)) });
  const cx = gaussianSmooth({ sigma, values: raw.map((frame) => frame.cx) });
  const cy = gaussianSmooth({ sigma, values: raw.map((frame) => frame.cy) });
  return raw.map((_, index) => ({
    cx: cx[index] ?? DESKTOP_WIDTH / 2,
    cy: cy[index] ?? DESKTOP_HEIGHT / 2,
    zoom: Math.exp(logZoom[index] ?? 0),
  }));
};

/** The crop a frame asks for: its top-left corner on the desktop, kept inside it. */
export const cropOf = ({ cx, cy, zoom }: DesktopFrame) => {
  const width = DESKTOP_WIDTH / zoom;
  const height = DESKTOP_HEIGHT / zoom;
  return {
    x: clamp({ max: DESKTOP_WIDTH - width, min: 0, value: cx - width / 2 }),
    y: clamp({ max: DESKTOP_HEIGHT - height, min: 0, value: cy - height / 2 }),
    zoom,
  };
};

/**
 * A piecewise-linear ffmpeg expression in `variable` through the samples,
 * holding the last value after the end. Neighbouring pieces meet exactly
 * (`gte(x,a)*lt(x,b)` with the same `b` as the next `a`), so every value of
 * the variable falls in exactly one piece. A gap between pieces would make the
 * expression 0 for that frame, which zoompan shows as a one-frame flash to
 * the wide shot.
 */
export const piecewiseExpression = ({
  samples,
  variable = "on",
}: {
  readonly samples: readonly { readonly t: number; readonly v: number }[];
  readonly variable?: string;
}) => {
  const terms: string[] = [];
  for (let index = 0; index + 1 < samples.length; index += 1) {
    const a = samples[index];
    const b = samples[index + 1];
    if (a === undefined || b === undefined || b.t <= a.t) {
      continue;
    }
    const slope = (b.v - a.v) / (b.t - a.t);
    terms.push(
      `gte(${variable},${fmt(a.t)})*lt(${variable},${fmt(b.t)})*(${fmt(a.v)}+(${variable}-${fmt(a.t)})*${fmt(slope)})`
    );
  }
  const last = samples.at(-1);
  if (last !== undefined) {
    terms.push(`gte(${variable},${fmt(last.t)})*${fmt(last.v)}`);
  }
  return terms.length === 0 ? "0" : terms.join("+");
};

/**
 * The zoompan expressions for zoom and crop corner, sampling the path every
 * `every` frames. They are written in zoompan's output frame number `on`, an
 * integer, so frame boundaries are exact.
 */
export const zoompanExpressions = ({
  every,
  path,
}: {
  readonly every: number;
  readonly path: readonly DesktopFrame[];
}) => {
  const picked = path.flatMap((frame, index) =>
    index % every === 0 || index === path.length - 1
      ? [{ crop: cropOf(frame), t: index }]
      : []
  );
  return {
    x: piecewiseExpression({ samples: picked.map(({ crop, t }) => ({ t, v: crop.x })) }),
    y: piecewiseExpression({ samples: picked.map(({ crop, t }) => ({ t, v: crop.y })) }),
    z: piecewiseExpression({ samples: picked.map(({ crop, t }) => ({ t, v: crop.zoom })) }),
  };
};
