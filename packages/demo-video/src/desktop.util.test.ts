import { describe, expect, test } from "bun:test";
import { DESKTOP_HEIGHT, DESKTOP_WIDTH } from "./demo.constant.ts";
import { contentMaskSvg, desktopSvg, endCardSvg, escapeXml } from "./desktop.util.ts";

describe("escapeXml", () => {
  test("escapes markup characters", () => {
    expect(escapeXml({ text: `<a href="x">&'` })).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&apos;");
  });
});

describe("desktopSvg", () => {
  const svg = desktopSvg({
    app: "Cave",
    barColor: "#1f2421",
    clock: "Tue 1 Dec  9:41 AM",
    title: "Cave — #launch",
  });

  test("is a desktop-sized SVG with the menu bar, app name and clock", () => {
    expect(svg).toContain(`width="${DESKTOP_WIDTH}"`);
    expect(svg).toContain(`height="${DESKTOP_HEIGHT}"`);
    expect(svg).toContain(">Cave</tspan>");
    expect(svg).toContain(">File</tspan>");
    expect(svg).toContain("9:41 AM");
  });

  test("draws a window with traffic lights and its title", () => {
    for (const colour of ["#ff5f57", "#febc2e", "#28c840"]) {
      expect(svg).toContain(colour);
    }
    expect(svg).toContain("Cave — #launch");
  });

  test("escapes the title", () => {
    expect(desktopSvg({ app: "A&B", barColor: "#000", clock: "", title: "<x>" })).toContain(
      "&lt;x&gt;"
    );
  });
});

describe("contentMaskSvg and endCardSvg", () => {
  test("the mask is a white rounded shape", () => {
    expect(contentMaskSvg()).toContain('fill="#fff');
  });

  test("the end card shows the title, subtitle and optional icon", () => {
    const card = endCardSvg({
      iconDataUri: "data:image/png;base64,AAAA",
      subtitle: "getcave.ai",
      title: "Docs review",
    });
    expect(card).toContain("Docs review");
    expect(card).toContain("getcave.ai");
    expect(card).toContain("data:image/png;base64,AAAA");
    expect(endCardSvg({ subtitle: "s", title: "t" })).not.toContain("<image");
  });
});
