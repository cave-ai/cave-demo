# demo-video

Makes Cave product demo videos from a spec. You write the story as data; the CLI seeds a local Cave, records it, and renders a macOS-style screen recording with a smooth camera, then adds music.

The videos in `videos/` were made with it: `docs-review`, `tasks`, `secrets`, `comments` and `cli`. Copy one to start a new demo.

## Requirements

- [Bun](https://bun.sh) 1.3 or later. Run `bun install` in this folder.
- [ffmpeg](https://ffmpeg.org) built with librsvg (`ffmpeg -decoders | grep svg`). Homebrew's and Ubuntu's builds have it.
- To record (not to render):
  - [agent-browser](https://www.npmjs.com/package/agent-browser).
  - A local Cave stack (see `videos/docs-review/stack`).
  - tmux, for a live terminal take.

## Commands

Run from this folder. Paths in the spec and in the flags are relative to the spec's folder.

```bash
bun src/cli.ts seed ../../videos/<name>/demo.json
```

```bash
bun src/cli.ts record ../../videos/<name>/demo.json
```

```bash
bun src/cli.ts render ../../videos/<name>/demo.json
```

```bash
bun src/cli.ts song ../../videos/<name>/demo.json music/song.m4a
```

| Command | What it does |
| --- | --- |
| `seed` | Creates the cast in a local Cave, and can be re-run safely: teammates with API keys, bots named for their provider (with its logo), and the channel with everyone in it. It refuses a database or API that isn't local. Tokens go to `.demo/state.json`, which must be git-ignored. |
| `reset` | Empties the channel, removes drafts, tasks and secret projects (the local stack holds only demo data), and starts from a fresh doc. `record` does this itself. |
| `record` | Records each take with agent-browser into `recording/<take>.mp4`. It logs each step's timing and the box of the element it acted on to `recording/log.json`. `--take <id>` re-records one take and keeps the rest; `--skip-live` skips a live terminal take and runs its `fallback` steps instead. |
| `render` | Writes the silent master `master/silent.mp4`. `--seconds 6` renders just the start. A one-minute video takes about two minutes. |
| `song` | Lays a song under the master (`--offset` seconds into the song) and writes `<spec id>.mp4`, then cuts the clips. |
| `clips` | Cuts one clip per take into `clips/`. |
| `release` | Writes what the site's releases page needs into `--out` (default `release/`): the video encoded for the web, a poster, captions, and the screenshots the spec's `release` section asks for. Point `--out` at the site's `public/releases`. |

`bun src/cli.ts <command> --help` lists every flag. The defaults match the local stack: the API at `http://127.0.0.1:3101`, the app at `https://cave-effect.localhost`, and the `kevin` agent-browser session.

## The spec

A spec is JSON, checked against `src/demo.schema.ts`:

```json
{
  "id": "docs-review",
  "title": "Docs review",
  "cast": {
    "kevin": { "kind": "owner", "name": "Kevin" },
    "maya": { "kind": "member", "name": "Maya" },
    "gemini": { "kind": "bot", "name": "Gemini", "provider": "gemini", "mcpClient": "gemini-cli" }
  },
  "channel": "launch",
  "doc": { "title": "Launch plan: Docs review", "content": "content/doc.md" },
  "endCard": { "title": "Docs review", "subtitle": "getcave.ai" },
  "takes": [
    {
      "id": "chat",
      "source": "browser",
      "start": "/tribe/{tribe}/chat/{channel}",
      "window": { "app": "Cave", "title": "Cave — #launch" },
      "steps": [
        { "kind": "say", "as": "maya", "text": "Gemini can split the metrics by week." },
        { "kind": "type", "into": { "css": "[contenteditable=true]" }, "text": "Great." },
        { "kind": "click", "target": { "label": "Send message" } }
      ]
    }
  ]
}
```

Steps:

| Kind | Fields | Notes |
| --- | --- | --- |
| `say` | `as`, `text` | A teammate posts in the channel through the REST API. |
| `agent-say` | `as`, `text`, `inDraftThreadOf?` | A bot posts through MCP. Its `mcpClient` sets the message badge. `inDraftThreadOf` posts in the thread under that cast member's draft. |
| `agent-draft` | `as`, `title`, `content?`, `note?`, `after?`, `background?`, `revise?`, `replaceSection?`, `replaceText?`, `answers?` | A bot proposes a draft through MCP. `after` waits for another cast member's draft first. `background` runs it alongside the take. `revise` with `replaceSection: {from, to, with}` rewrites one section of the doc as it is now; `replaceText: {find, with}` swaps one piece of text. `answers` links the draft to the newest open comment containing that text, so applying it resolves the comment. |
| `agent-call` | `as`, `tool`, `args`, `save?`, `background?`, `delayMs?` | Anyone in the cast calls any Cave MCP tool, for the parts of Cave the other steps don't cover (tasks, secrets…). String arguments can use `{channel}`, `{doc}`, `{tribe}`, `{saved.<name>.<field>}` for a result saved earlier with `save`, and `{secretEnv:<project>/<environment>}`. |
| `select` | `in`, `text`, `contextMenu?` | Drags across that text inside the element to select it, then right-clicks it if `contextMenu` is set. |
| `click` | `target`, `approach?`, `hover?`, `rest?`, `thenVisible?`, `thenUrlContains?` | Glides the pointer and clicks. `approach: "above"` comes in from above, clear of hover popups. `thenVisible` and `thenUrlContains` check the click worked and retry. |
| `type` | `into`, `text` | Clicks the field, then types word by word. |
| `scroll`, `open`, `wait` | `to` / `path` / `ms`, `for` | `wait.for` waits for an element. |
| `terminal-prompt` | `prompt`, `until`, `waitForDraftBy?` | Types into the take's tmux session and waits until the screen matches `until` (a regex, multiline). For Claude Code, match its end-of-turn line: `✻ .* · done [0-9]`. For a shell command, match the empty prompt: `^\\$\\s*$`. |

A target is `{ css?, label?, text?, within? }`: a CSS selector, an `aria-label`, or a control's exact text, optionally inside another element.

Every step can also set:

- `id`: a name for the step in the log.
- `pace`: `slow`, `normal`, `fast` or `skip`.
- `camera`: where the camera goes.
  - `wide`: the whole desktop.
  - `window`: the app window filling the frame.
  - `follow`: the element the step acted on.
  - `hold`: stay where it is.
  - `{ "zoom": 1.4, "at": { "x": 700, "y": 300 } }`: a fixed zoom on a point, in app pixels.

By default the camera follows clicks, typing and messages, and pulls out for page changes.

`follow` never zooms past the point where the whole element, with a margin, still fits. A view smaller than the app window always stays inside it. If the next element is already well in shot, the camera holds instead of re-aiming. Prefer `window` to a fixed zoom: a fixed zoom can cut a panel mid-word.

`render` and `song` read `pace` and `camera` from the spec as it is now, matched to the recording by step id. Changing them needs a re-render, not a re-record.

A take has:

- `source`: `browser` or `terminal`.
- `window`: the app name and title, for the menu bar and title bar.
- `start`: an app path. It can use `{tribe}`, `{channel}` and `{doc}`.
- `visit`: app paths opened off camera before `start`. The app remembers the last page of each section, so visiting `/tribe/{tribe}/tasks` makes the Tasks link land on the list, not on a page from an earlier take.
- `terminal` (terminal takes only): `{ browserSession, tmux, command?, cwd?, tab? }`. `command` runs before recording and can use the same placeholders as `start`. `tab` is the terminal page's tab text; it defaults to the window title.
- `fallback`: steps that run off camera when a live take is skipped.
- `fps`: the recording frame rate. The default is 24 for browser takes and 15 for terminal takes. agent-browser abandons a recording whose encoder falls behind, and that happens at 30 fps and 2× scale while agents are busy. The render is always 30 fps.

Before each take, the recorder checks that the browser is sending frames. After the take, it checks that the file has about the take's length. A failed take stops the run with a clear error instead of leaving an empty file for the renderer.

## The release page

A spec's `release` section says what `demo release` writes for the site's releases page:

```json
"release": {
  "poster": 27.5,
  "stills": [
    { "name": "chat", "take": "work", "step": 4, "after": 1.5, "crop": { "x": 0, "y": 0, "w": 1080, "h": 360 } },
    { "name": "done", "take": "work", "step": "done", "after": 1.2 }
  ]
}
```

- `poster`: seconds into the finished video.
- `stills`: screenshots from a take's raw recording (the app alone, without the desktop), `after` seconds after a step ends. `step` is the step's id or its index in the take. `crop` keeps part of the 1440 × 810 window, in CSS pixels; leave it out for the whole window. Each is written as `<spec id>-<name>.webp`, 1600 pixels wide.

The command also writes `<spec id>.mp4` (re-encoded for the web), `<spec id>.jpg` and `<spec id>.vtt` (captions for the music). Then add an entry to `client/site/src/lib/releases.ts` in cave-monorepo.

## How it works

| File | Role |
| --- | --- |
| `cli.ts` | The commands. |
| `seed.ts`, `seed.util.ts` | Seed and reset. These use Bun's Postgres client for the rows the API can't create. |
| `cave.client.ts` | Cave's REST API and an MCP session (JSON-RPC over HTTP). |
| `agents.ts` | The scripted `say`, `agent-say` and `agent-draft` steps. |
| `browser.ts`, `recorder.ts`, `recorder.util.ts` | agent-browser driving and the recorder. |
| `timeline.util.ts` | Speeds per step, the cut of each take, and crossfades. |
| `camera.util.ts` | Camera targets, the smoothed path, and the zoompan expressions. |
| `desktop.util.ts` | The wallpaper, menu bar, window and end card, as SVG. |
| `render-graph.util.ts`, `render.ts` | The ffmpeg filter graph and the render. |
| `music.ts`, `music.util.ts` | The song and the clips. |
| `release.ts`, `release.util.ts` | The files for the releases page. |
| `agents.util.ts` | Placeholders in `agent-call` arguments. |

Everything in `*.util.ts` is pure and unit-tested (`bun test`).

The renderer writes each piecewise-linear expression (the retime and the camera) so that its pieces meet exactly. A frame that fell in a gap between two pieces would get a zero value and show as a one-frame flash, so keep that property if you change them. `bun test` checks it.
