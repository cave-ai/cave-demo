import { describe, expect, test } from "bun:test";
import type { RecordingLog } from "./demo.schema.ts";
import { musicCaptions, stillFilter, stillSeconds, vttTime } from "./release.util.ts";

const log: RecordingLog = {
  recordedAt: "2026-12-02T00:00:00Z",
  spec: "demo.json",
  takes: [
    {
      duration: 20,
      file: "work.mp4",
      steps: [
        { at: 1, end: 2, id: "say-1", kind: "say", start: 0 },
        { at: 5, end: 6.5, id: "open-task", kind: "click", start: 4 },
        { at: 18, end: 19.99, id: "wait-3", kind: "wait", start: 18 },
      ],
      take: "work",
    },
  ],
};

describe("release media", () => {
  test("formats WebVTT times", () => {
    expect(vttTime({ seconds: 64.7 })).toBe("00:01:04.700");
    expect(vttTime({ seconds: 3725.004 })).toBe("01:02:05.004");
  });

  test("captions the music and its fade", () => {
    expect(musicCaptions({ duration: 30, fadeSeconds: 4 })).toContain(
      "00:00:26.000 --> 00:00:30.000\n[Music fades out]"
    );
  });

  test("finds a still by step id or index, and keeps it inside the take", () => {
    expect(stillSeconds({ log, still: { after: 0.5, name: "a", step: "open-task", take: "work" } })).toBe(7);
    expect(stillSeconds({ log, still: { name: "b", step: 0, take: "work" } })).toBe(2);
    expect(stillSeconds({ log, still: { after: 2, name: "c", step: 2, take: "work" } })).toBeCloseTo(19.9);
    expect(stillSeconds({ log, still: { name: "d", step: "missing", take: "work" } })).toBeUndefined();
  });

  test("crops in app pixels at the recording's scale", () => {
    expect(
      stillFilter({ still: { crop: { h: 400, w: 800, x: 220, y: 0 }, name: "a", step: 0, take: "work" }, width: 1600 })
    ).toBe("crop=1600:800:440:0,scale=1600:-2:flags=lanczos");
    expect(stillFilter({ still: { name: "a", step: 0, take: "work" }, width: 1600 })).toBe(
      "scale=1600:-2:flags=lanczos"
    );
  });
});
