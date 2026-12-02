# Secrets for agents demo

A product demo, about 35 seconds long, recorded in the real app and presented as a macOS screen recording. It's on the releases page at getcave.ai/releases#secrets.

The story: Stripe rotates the checkout keys and Maya asks the team to stop passing them around in DMs. Kevin has Claude Code, live in a terminal, move the keys from `.env.local` into Cave secrets, delete the file and tell `#checkout`. Kevin then opens the checkout project in Secrets and reveals one value. Agents can write secrets but not read them back.

## Share it

`secrets.mp4` is the full demo, 1080p, with music. `clips/` has one clip per take.

## How it's made

The video comes from one spec, `demo.json`, and the demo CLI in [`packages/demo-video`](../../packages/demo-video); its README has the full spec reference, and `videos/docs-review/README.md` walks through each step. From `packages/demo-video`:

```bash
bun src/cli.ts render ../../videos/secrets/demo.json
```

```bash
bun src/cli.ts song ../../videos/secrets/demo.json music/cave-loop.m4a
```

```bash
bun src/cli.ts release ../../videos/secrets/demo.json --out ~/cave-monorepo/client/site/public/releases
```

Rendering needs only `recording/`; change `pace` and `camera` in the spec and render again. To re-record, start the local stack with the scripts in `videos/docs-review/stack`, then run `seed` and `record` with this spec. Recording resets the channel, docs, tasks and secret projects in the local stack.

The Claude Code take is live, so it's worded differently on every take. It needs `~/.demo-env.local` (made-up test keys, copied to `~/launch-notes/.env.local` before each take) and `~/launch-notes/.mcp.json` pointing at the local MCP endpoint with the Claude Code bot's token. `--skip-live` runs the scripted `fallback` instead. The keys in the spec and the video are fake.

`assets` and `music/cave-loop.m4a` link to docs-review's.
