import { describe, expect, test } from "bun:test";
import { fillArgs, placeholdersIn, savedValues, secretEnvRef } from "./agents.util.ts";

describe("agent-call arguments", () => {
  test("finds placeholders in nested arguments", () => {
    expect(
      placeholdersIn({
        args: { content: "In {channel}", ids: ["{saved.task.id}"], n: 3, nested: { e: "{secretEnv:checkout/development}" } },
      })
    ).toEqual(["channel", "saved.task.id", "secretEnv:checkout/development"]);
  });

  test("fills known placeholders and keeps unknown ones", () => {
    expect(
      fillArgs({
        args: { status: "done", taskId: "{saved.task.id}", text: "See {missing}" },
        values: { "saved.task.id": "task_1" },
      })
    ).toEqual({ status: "done", taskId: "task_1", text: "See {missing}" });
  });

  test("saves a result's plain fields", () => {
    expect(savedValues({ name: "task", result: { id: "task_1", nested: {}, number: 4 } })).toEqual({
      "saved.task.id": "task_1",
      "saved.task.number": "4",
    });
  });

  test("reads a secret environment reference", () => {
    expect(secretEnvRef({ name: "secretEnv:checkout/development" })).toEqual({
      environment: "development",
      project: "checkout",
    });
    expect(secretEnvRef({ name: "channel" })).toBeUndefined();
  });
});
