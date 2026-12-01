import { describe, expect, test } from "bun:test";
import {
  demoApiKey,
  demoRowIds,
  docCommentChannelId,
  draftMessageId,
  fillTemplate,
  isLocalUrl,
  replaceSection,
  sha256Hex,
} from "./seed.util.ts";

describe("isLocalUrl", () => {
  test("accepts loopback hosts and *.localhost", () => {
    expect(isLocalUrl({ url: "postgresql://postgres@127.0.0.1:5432/cave" })).toBe(true);
    expect(isLocalUrl({ url: "postgresql://postgres@localhost/cave" })).toBe(true);
    expect(isLocalUrl({ url: "https://api.cave-effect.localhost" })).toBe(true);
    expect(isLocalUrl({ url: "http://[::1]:3101" })).toBe(true);
  });

  test("refuses remote hosts and junk", () => {
    expect(isLocalUrl({ url: "postgresql://postgres@db.example.com/cave" })).toBe(false);
    expect(isLocalUrl({ url: "https://localhost.example.com" })).toBe(false);
    expect(isLocalUrl({ url: "not a url" })).toBe(false);
  });
});

describe("demo identities", () => {
  test("are fixed per cast key", () => {
    expect(demoRowIds({ key: "maya" })).toEqual({
      apiKey: "demo_apikey_maya",
      member: "demo_member_maya",
      user: "demo_user_maya",
    });
    expect(demoApiKey({ key: "maya" })).toBe(demoApiKey({ key: "maya" }));
    expect(demoApiKey({ key: "maya" }).startsWith("cave_sk_")).toBe(true);
  });

  test("hashes keys as SHA-256 hex", async () => {
    expect(await sha256Hex({ value: "abc" })).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });
});

describe("replaceSection", () => {
  const doc =
    "# Plan\n\n## Rollout\n\nEveryone Monday.\n\n## Success metrics\n\n- 40% comment.\n\n## Open questions\n\n- None.\n";

  test("swaps a section's body and keeps its heading and the rest", () => {
    expect(
      replaceSection({
        content: doc,
        from: "## Success metrics",
        to: "## Open questions",
        with: "- Week 1: 30%.\n",
      })
    ).toBe(
      "# Plan\n\n## Rollout\n\nEveryone Monday.\n\n## Success metrics\n\n- Week 1: 30%.\n\n## Open questions\n\n- None.\n"
    );
  });

  test("runs to the end when the next heading is missing", () => {
    expect(
      replaceSection({ content: doc, from: "## Open questions", to: "## Nope", with: "- One." })
    ).toBe(
      "# Plan\n\n## Rollout\n\nEveryone Monday.\n\n## Success metrics\n\n- 40% comment.\n\n## Open questions\n\n- One.\n"
    );
  });

  test("returns undefined when the section isn't there", () => {
    expect(
      replaceSection({ content: doc, from: "## Risks", to: "## Open questions", with: "x" })
    ).toBeNull();
  });
});

describe("ids and templates", () => {
  test("derive a doc's comment channel and a draft's message", () => {
    expect(docCommentChannelId({ docId: "doc_abc" })).toBe("chnl_doc_abc");
    expect(draftMessageId({ draftId: "docdft_x" })).toBe("msg_docdft_x");
  });

  test("fill known placeholders and leave the rest", () => {
    expect(
      fillTemplate({
        template: "/tribe/{tribe}/chat/{channel}/{x}",
        values: { channel: "c1", tribe: "cave" },
      })
    ).toBe("/tribe/cave/chat/c1/{x}");
  });
});
