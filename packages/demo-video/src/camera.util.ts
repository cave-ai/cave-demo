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

/** App zoom grows the desktop zoom faster, because the app window fills only part of the desktop. */
const DESKTOP_ZOOM_PER_APP_ZOOM = 1.55;

/** Space kept around a followed element, in app pixels. */
const FOLLOW_MARGIN = 48;

/** The desktop zoom for an app zoom. */
export const desktopZoom = ({ zoom }: { readonly zoom: number }) =>
  1 + (zoom - 1) * DESKTOP_ZOOM_PER_APP_ZOOM;

/** How much of the app, in app pixels, a camera at this zoom shows. */
export const viewSize = ({ zoom }: { readonly zoom: number }) => {
  const desktop = desktopZoom({ zoom });
  return {
    h: DESKTOP_HEIGHT / RECORD_SCALE / desktop,
    w: DESKTOP_WIDTH / RECORD_SCALE / desktop,
  };
};

/** The app zoom at which the view is exactly as wide as the app window. */
const WINDOW_FILL_ZOOM =
  1 + (DESKTOP_WIDTH / RECORD_SCALE / APP_WIDTH - 1) / DESKTOP_ZOOM_PER_APP_ZOOM;

const centreOnAxis = ({ size, value, view }: { readonly size: number; readonly value: number; readonly view: number }) =>
  view >= size ? size / 2 : clamp({ max: size - view / 2, min: view / 2, value });

/**
 * Keeps a view of the given zoom inside the app window, so the camera never
 * shows the desktop beside the window while cutting off the app.
 */
export const centreInApp = ({ x, y, zoom }: CameraTarget) => {
  const view = viewSize({ zoom });
  return {
    x: centreOnAxis({ size: APP_WIDTH, value: x, view: view.w }),
    y: centreOnAxis({ size: APP_HEIGHT, value: y, view: view.h }),
  };
};

/** 0→1 with zero slope and curvature at both ends. */
export const smootherStep = ({ x }: { readonly x: number }) => x * x * x * (x * (6 * x - 15) + 10);

const fmt = (value: number) => (Math.abs(value) < 1e-9 ? "0" : value.toFixed(4));

/** The whole desktop. */
export const wideTarget = (): CameraTarget => ({ x: APP_WIDTH / 2, y: APP_HEIGHT / 2, zoom: 1 });

/** The app window filling the frame, edge to edge. */
export const windowTarget = (): CameraTarget => ({
  x: APP_WIDTH / 2,
  y: APP_HEIGHT / 2,
  zoom: WINDOW_FILL_ZOOM,
});

/**
 * A zoom that makes the element comfortably large without losing its
 * surroundings, centred on it but kept inside the app window.
 */
export const followTarget = ({ box }: { readonly box: Box }): CameraTarget => {
  const comfortable = clamp({
    max: FOLLOW_MAX_ZOOM,
    min: FOLLOW_MIN_ZOOM,
    value: Math.min((APP_WIDTH * 0.5) / (box.w + 60), (APP_HEIGHT * 0.5) / (box.h + 60)),
  });
  // Never zoom past the point where the whole element (and a margin) still fits.
  const fitDesktop = Math.min(
    DESKTOP_WIDTH / RECORD_SCALE / (box.w + 2 * FOLLOW_MARGIN),
    DESKTOP_HEIGHT / RECORD_SCALE / (box.h + 2 * FOLLOW_MARGIN)
  );
  const fits = 1 + (fitDesktop - 1) / DESKTOP_ZOOM_PER_APP_ZOOM;
  const zoom = clamp({ max: comfortable, min: 1, value: fits });
  return { ...centreInApp({ x: box.x + box.w / 2, y: box.y + box.h / 2, zoom }), zoom };
};

/** What a step does with the camera when the spec doesn't say. */
export const defaultCameraHint = ({ kind }: { readonly kind: string }): CameraHint => {
  switch (kind) {
    case "click":
    case "select":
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
  if (hint === "window") {
    return windowTarget();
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

/** The part of the app, in app pixels, that a target actually shows. */
export const appViewOf = (target: CameraTarget): Box => {
  const frame = toDesktopFrame(target);
  const view = viewSize({ zoom: target.zoom });
  const centreX = (frame.cx - CONTENT_X) / RECORD_SCALE;
  const centreY = (frame.cy - CONTENT_Y) / RECORD_SCALE;
  return { h: view.h, w: view.w, x: centreX - view.w / 2, y: centreY - view.h / 2 };
};

/**
 * True when the camera can stay where it is: the element is already in shot
 * with room around it, and the new framing wouldn't be much closer. Fewer,
 * larger moves read as one continuous shot.
 */
const alreadyFramed = ({
  box,
  previous,
  wanted,
}: {
  readonly box: Box | undefined;
  readonly previous: CameraTarget;
  readonly wanted: CameraTarget;
}) => {
  if (box === undefined || wanted === previous || wanted.zoom - previous.zoom > 0.15) {
    return false;
  }
  const view = appViewOf(previous);
  const margin = 24;
  return (
    box.x - margin >= view.x &&
    box.y - margin >= view.y &&
    box.x + box.w + margin <= view.x + view.w &&
    box.y + box.h + margin <= view.y + view.h
  );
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
    const wanted = targetForStep({ previous, step });
    const target = alreadyFramed({ box: step.box, previous, wanted }) ? previous : wanted;
    if (target === previous && keys.length > 1) {
      continue;
    }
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
  // Fully on the point by the time the view is no wider than the window, so
  // the framing centreInApp chose is the framing shown.
  const blend = smootherStep({
    x: clamp({ max: 1, min: 0, value: (zoom - 1) / (WINDOW_FILL_ZOOM - 1) }),
  });
  const pointX = CONTENT_X + x * RECORD_SCALE;
  const pointY = CONTENT_Y + y * RECORD_SCALE;
  return {
    cx: DESKTOP_WIDTH / 2 + (pointX - DESKTOP_WIDTH / 2) * blend,
    cy: DESKTOP_HEIGHT / 2 + (pointY - DESKTOP_HEIGHT / 2) * blend,
    zoom: desktopZoom({ zoom }),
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
