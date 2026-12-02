# Tasks with agents demo

A product demo, about 30 seconds long, recorded in the real app and presented as a macOS screen recording. It's on the releases page at getcave.ai/releases#tasks.

The story: Maya reports Safari checkout errors in `#checkout` and Kevin asks Codex to take it. Codex makes a task through MCP and says so. In Tasks, Kevin opens it as Codex comments what it found and the fix. Kevin replies, marks it done, and opens the task's comments in chat, with the task beside the thread.

## Share it

`tasks.mp4` is the full demo, 1080p, with music. `clips/` has one clip per take.

## How it's made

The video comes from one spec, `demo.json`, and the demo CLI in [`packages/demo-video`](../../packages/demo-video); its README has the full spec reference, and `videos/docs-review/README.md` walks through each step. From `packages/demo-video`:

```bash
bun src/cli.ts render ../../videos/tasks/demo.json
```

```bash
bun src/cli.ts song ../../videos/tasks/demo.json music/cave-loop.m4a
```

```bash
bun src/cli.ts release ../../videos/tasks/demo.json --out ~/cave-monorepo/client/site/public/releases
```

Rendering needs only `recording/`; change `pace` and `camera` in the spec and render again. To re-record, start the local stack with the scripts in `videos/docs-review/stack`, then run `seed` and `record` with this spec. Recording resets the channel, docs, tasks and secret projects in the local stack.

`assets` and `music/cave-loop.m4a` link to docs-review's.
