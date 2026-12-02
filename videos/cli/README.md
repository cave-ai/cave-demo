# Cave from the terminal demo

A product demo, about 17 seconds long, recorded in the real app and presented as a macOS screen recording. It's on the releases page at getcave.ai/releases#cli.

The story: Kevin lists tasks with the Cave CLI, creates one, and posts in `#checkout`, then sees the message and the task in the app.

## Share it

`cli.mp4` is the full demo, 1080p, with music. `clips/` has one clip per take.

## How it's made

The video comes from one spec, `demo.json`, and the demo CLI in [`packages/demo-video`](../../packages/demo-video); its README has the full spec reference, and `videos/docs-review/README.md` walks through each step. From `packages/demo-video`:

```bash
bun src/cli.ts render ../../videos/cli/demo.json
```

```bash
bun src/cli.ts song ../../videos/cli/demo.json music/cave-loop.m4a
```

```bash
bun src/cli.ts release ../../videos/cli/demo.json --out ~/cave-monorepo/client/site/public/releases
```

Rendering needs only `recording/`; change `pace` and `camera` in the spec and render again. To re-record, start the local stack with the scripts in `videos/docs-review/stack`, then run `seed` and `record` with this spec. Recording resets the channel, docs, tasks and secret projects in the local stack.

The terminal take runs the CLI built from cave-monorepo (`bun run build` in `client/cli-effect`), through a `~/bin/cave` wrapper, signed in to the local stack with `cave config set-api-url` and `cave auth set`. `$CHECKOUT` is the channel id, set by the take's `terminal.command`.

`assets` and `music/cave-loop.m4a` link to docs-review's.
