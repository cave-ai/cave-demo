import { describe, expect, test } from "bun:test";
import { clipFades, clipRanges, songFilter } from "./music.util.ts";

describe("songFilter", () => {
  test("fits the song to the video and fades it out over the end card", () => {
    const filter = songFilter({ duration: 60 });
    expect(filter).toContain("atrim=0:60.00");
    expect(filter).toContain("afade=t=out:st=57.50:d=2.50");
    expect(filter.endsWith("[a]")).toBe(true);
  });
});

describe("clipRanges", () => {
  const takes = [
    { id: "chat", outEnd: 10, outStart: 0, title: "Chat" },
    { id: "review", outEnd: 30, outStart: 9.5, title: "Review" },
  ];

  test("cuts at the middle of each crossfade and keeps the end card on the last clip", () => {
    expect(clipRanges({ crossfade: 0.5, takes, total: 32.6 })).toEqual([
      { end: 9.75, id: "01-chat", start: 0, title: "Chat" },
      { end: 32.6, id: "02-review", start: 9.75, title: "Review" },
    ]);
  });
});

describe("clipFades", () => {
  test("fades in and out for both streams", () => {
    expect(clipFades({ length: 10 })).toEqual({
      audio: "afade=t=in:d=0.25,afade=t=out:st=9.60:d=0.4",
      video: "fade=t=in:d=0.25,fade=t=out:st=9.60:d=0.4",
    });
  });
});
