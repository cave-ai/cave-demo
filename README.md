# Cave demo

The presentation workspace behind [demo.getcave.ai](https://demo.getcave.ai), built with [open-slide](https://open-slide.dev).

## Fork and run

You need Node.js 22 or later.

1. Fork this repository on GitHub.
2. Clone your fork.
3. Install the dependencies and start the local server:

```bash
npm install
npm run dev
```

Presentations live in `slides/` and reusable themes live in `themes/`.

Product demo videos live in `videos/`. Each one has its own README with how to share it, swap its song, and re-edit it. Start with [`videos/docs-review`](videos/docs-review).

They're made with [`packages/demo-video`](packages/demo-video): you write the story as a spec, and it seeds a local Cave, records the takes, and renders a macOS-style screen recording with a following camera and music. In Claude Code, the `demo-video` skill walks a new session through making one.

## Deploy your fork

Sign in to your own Cloudflare account, then deploy:

```bash
npx wrangler login
npm run deploy
```

This deploys a Worker named `cave-demo` to the Cloudflare account you signed in to. Change `name` in `wrangler.jsonc` if you want to use a different Worker name.

## Cave production

`demo.getcave.ai` is maintained by Cave. Forks and pull requests cannot deploy to it.

Cave maintainers can publish the production Worker with:

```bash
npm run deploy:production
```

## License

The software source code is available under the [MIT License](LICENSE). Cave branding, trademarks, presentation copy, and brand assets are not included in that license; see [NOTICE.md](NOTICE.md).
