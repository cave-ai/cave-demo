import { describe, expect, test } from "bun:test";
import {
  beatAfter,
  boxScript,
  centreOf,
  clickScript,
  findScript,
  scrollNeeded,
  secondsSince,
  stepId,
  typingChunks,
} from "./recorder.util.ts";

describe("findScript", () => {
  test("uses CSS, aria-label or control text, inside `within`", () => {
    expect(findScript({ target: { css: "[contenteditable=true]" } })).toContain(
      '"[contenteditable=true]"'
    );
    expect(findScript({ target: { label: "Apply draft" } })).toContain(
      '[aria-label=\\"Apply draft\\"]'
    );
    const byText = findScript({ target: { text: "Reply", within: "article" } });
    expect(byText).toContain('document.querySelector("article")');
    expect(byText).toContain('e.textContent.trim() === "Reply"');
  });

  test("box and click scripts wrap the finder", () => {
    expect(boxScript({ target: { label: "Send message" } })).toContain("getBoundingClientRect");
    expect(clickScript({ target: { label: "Send message" } })).toContain("e.click()");
  });
});

describe("pointer helpers", () => {
  test("centre a box on whole pixels", () => {
    expect(centreOf({ box: { h: 11, w: 21, x: 10, y: 20 } })).toEqual({ x: 21, y: 26 });
  });

  test("scroll only when the target is outside the middle band", () => {
    expect(scrollNeeded({ box: { h: 20, w: 10, x: 0, y: 400 }, viewportHeight: 810 })).toBe(0);
    expect(scrollNeeded({ box: { h: 20, w: 10, x: 0, y: 760 }, viewportHeight: 810 })).toBe(1);
    expect(scrollNeeded({ box: { h: 20, w: 10, x: 0, y: 10 }, viewportHeight: 810 })).toBe(-1);
  });
});

describe("pacing", () => {
  test("gives messages reading time by length, capped", () => {
    const short = beatAfter({ step: { as: "maya", kind: "say", text: "Yes." } });
    const long = beatAfter({ step: { as: "maya", kind: "say", text: "x".repeat(500) } });
    expect(short).toBeLessThan(long);
    expect(long).toBe(2600);
    expect(beatAfter({ step: { kind: "wait", ms: 100 } })).toBe(0);
  });

  test("types word by word, keeping spaces", () => {
    expect(typingChunks({ text: "Great. I'll go" })).toEqual(["Great. ", "I'll ", "go"]);
  });

  test("names steps and times them in seconds", () => {
    expect(stepId({ index: 2, step: { kind: "wait" } })).toBe("wait-3");
    expect(stepId({ index: 2, step: { id: "docs", kind: "wait" } })).toBe("docs");
    expect(secondsSince({ nowMs: 2500, startMs: 1000 })).toBe(1.5);
  });
});
