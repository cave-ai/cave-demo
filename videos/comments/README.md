# Comment to draft demo

A product demo, about 20 seconds long, recorded in the real app and presented as a macOS screen recording. It's on the releases page at getcave.ai/releases#comments.

The story: Kevin selects "Monday" in the Checkout v2 release plan, right-clicks, and comments to ask Gemini to start stage 1 on Tuesday. Gemini answers that comment with a draft. Kevin opens it, sees the change in place, and applies it; the comment resolves itself.

## Share it

`comments.mp4` is the full demo, 1080p, with music. `clips/` has one clip per take.

## How it's made

The video comes from one spec, `demo.json`, and the demo CLI in [`packages/demo-video`](../../packages/demo-video); its README has the full spec reference, and `videos/docs-review/README.md` walks through each step. From `packages/demo-video`:

```bash
bun src/cli.ts render ../../videos/comments/demo.json
```

```bash
bun src/cli.ts song ../../videos/comments/demo.json music/cave-loop.m4a
```

```bash
bun src/cli.ts release ../../videos/comments/demo.json --out ~/cave-monorepo/client/site/public/releases
```

Rendering needs only `recording/`; change `pace` and `camera` in the spec and render again. To re-record, start the local stack with the scripts in `videos/docs-review/stack`, then run `seed` and `record` with this spec. Recording resets the channel, docs, tasks and secret projects in the local stack.

`assets` and `music/cave-loop.m4a` link to docs-review's.
