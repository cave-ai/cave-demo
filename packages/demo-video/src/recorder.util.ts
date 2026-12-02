import type { Box, Step } from "./demo.schema.ts";

/** How a spec names an element: CSS, an aria-label, or a control's text, optionally inside another element. */
export interface TargetQuery {
  readonly css?: string;
  readonly label?: string;
  readonly text?: string;
  readonly within?: string;
}

/**
 * A page expression that finds the target, preferring one that is on screen.
 * Labels match `aria-label`; text matches a control's trimmed text exactly.
 */
export const findScript = ({ target }: { readonly target: TargetQuery }) => {
  const root =
    target.within === undefined
      ? "document"
      : `document.querySelector(${JSON.stringify(target.within)})`;
  const selector =
    target.css ??
    (target.label === undefined
      ? "button, a, [role=button]"
      : `[aria-label=${JSON.stringify(target.label)}]`);
  const textTest =
    target.text === undefined ? "true" : `e.textContent.trim() === ${JSON.stringify(target.text)}`;
  return `(() => { const root = ${root}; if (!root) return null; const all = [...root.querySelectorAll(${JSON.stringify(selector)})].filter((e) => ${textTest}); return all.find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) ?? all[0] ?? null; })()`;
};

/** A page expression giving the target's box in CSS pixels, or null when it isn't there. */
export const boxScript = ({ target }: { readonly target: TargetQuery }) =>
  `(() => { const e = ${findScript({ target })}; if (!e) return null; const r = e.getBoundingClientRect(); if (r.width === 0 && r.height === 0) return null; return { h: r.height, w: r.width, x: r.x, y: r.y }; })()`;

/**
 * A page expression giving where a piece of text starts and ends inside the
 * target (the points to drag between to select it) and its box, or null.
 */
export const textRangeScript = ({
  target,
  text,
}: {
  readonly target: TargetQuery;
  readonly text: string;
}) =>
  `(() => { const root = ${findScript({ target })}; if (!root) return null; const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let node; while ((node = walk.nextNode())) { const i = node.textContent.indexOf(${JSON.stringify(text)}); if (i < 0) continue; const range = document.createRange(); range.setStart(node, i); range.setEnd(node, i + ${text.length}); const rects = [...range.getClientRects()]; const first = rects[0]; const last = rects.at(-1); const b = range.getBoundingClientRect(); if (!first || !last) return null; return { box: { h: b.height, w: b.width, x: b.x, y: b.y }, end: { x: last.right - 1, y: last.top + last.height / 2 }, start: { x: first.left + 1, y: first.top + first.height / 2 } }; } return null; })()`;

/** A page expression that clicks the target directly (the fallback when a pointer click misses). */
export const clickScript = ({ target }: { readonly target: TargetQuery }) =>
  `(() => { const e = ${findScript({ target })}; if (!e) return false; e.click(); return true; })()`;

/** The middle of a box, rounded to whole pixels for the pointer. */
export const centreOf = ({ box }: { readonly box: Box }) => ({
  x: Math.round(box.x + box.w / 2),
  y: Math.round(box.y + box.h / 2),
});

/**
 * Whether a box sits comfortably in the viewport's middle band; if not, which
 * way to scroll (positive is down).
 */
export const scrollNeeded = ({
  box,
  viewportHeight,
}: {
  readonly box: Box;
  readonly viewportHeight: number;
}) => {
  const centre = box.y + box.h / 2;
  const top = viewportHeight * 0.15;
  const bottom = viewportHeight * 0.75;
  if (centre < top) {
    return -1;
  }
  return centre > bottom ? 1 : 0;
};

const READ_BASE_MS = 900;
const READ_PER_CHAR_MS = 22;
const READ_MAX_MS = 2600;

/**
 * How long the recording lingers after a step so it reads naturally. Messages
 * get time to read in proportion to their length; the render speeds it up.
 */
export const beatAfter = ({ step }: { readonly step: Step }) => {
  if (step.kind === "say" || step.kind === "agent-say") {
    return Math.min(READ_MAX_MS, READ_BASE_MS + step.text.length * READ_PER_CHAR_MS);
  }
  if (step.kind === "click" || step.kind === "type" || step.kind === "select") {
    return 450;
  }
  if (step.kind === "agent-call") {
    return step.background === true ? 0 : 1500;
  }
  return step.kind === "open" ? 2500 : 0;
};

/** Splits typed text into words (keeping their spaces), so typing looks human. */
export const typingChunks = ({ text }: { readonly text: string }) =>
  text.match(/\S+\s*|\s+/gu) ?? [];

/** A step's id in the log: its own, or its kind and position. */
export const stepId = ({ index, step }: { readonly index: number; readonly step: Step }) =>
  step.id ?? `${step.kind}-${index + 1}`;

/** Seconds since `startMs`, to the millisecond. */
export const secondsSince = ({
  nowMs,
  startMs,
}: {
  readonly nowMs: number;
  readonly startMs: number;
}) => Math.round(nowMs - startMs) / 1000;
