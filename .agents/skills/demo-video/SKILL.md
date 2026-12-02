---
name: demo-video
description: Use this skill to make, re-record, re-edit or re-score a Cave product demo video, the macOS screen-recording style with a following camera, like `videos/docs-review`, and to publish it on the site's releases page. Triggers on phrases like "make a demo video of X", "record a launch video", "add a release", "re-record the docs review demo", "change the song", "the video flickers", "make the camera calmer", or any work under `videos/` or `packages/demo-video`. Do NOT use for slides; those are the open-slide skills.
---

# Make a Cave demo video

Videos are made by `packages/demo-video` (read its README for the spec reference). Each video lives in `videos/<name>/`:

```txt
videos/<name>/
  demo.json          the spec: cast, doc, takes and steps
  content/           markdown the spec points at (doc, drafts)
  assets/            icon.png and fonts/ for the end card and window titles
  recording/         <take>.mp4 and log.json, written by `record`
  master/silent.mp4  written by `render`
  <name>.mp4         written by `song`; clips/ written by `song` or `clips`
  music/             the song
  stack/             scripts that start the local Cave stack (copy from docs-review)
  .gitignore         must ignore .demo/ (local tokens) and master/.render/
  README.md          how to share, change the song, re-edit and re-record
```

Run commands from `packages/demo-video` (`bun install` once):

```bash
cd packages/demo-video
```

```bash
bun src/cli.ts render ../../videos/<name>/demo.json
```

## Pick the job

| The ask | Do this |
| --- | --- |
| Change the song | `song <spec> <file> [--offset s]`. No stack needed. |
| Change pace or camera | Edit `pace` or `camera` on steps in `demo.json`, then `render`, then `song`. No stack needed. |
| Fix how a take looks or what happens in it | Start the stack, `seed`, then `record --take <id>`, then `render` and `song`. |
| A new feature demo | The full workflow below. |
| Put a demo on the releases page | Step 10 below. |

## Full workflow for a new demo

1. **Write the story first, in one paragraph.**
   - Start from a real question in chat that bounces between teammates (two or three short lines, not more).
   - Agents (Claude Code, Gemini, Codex) do the work.
   - A person reviews and applies it.
   - End on the finished result.

   Aim for 45 to 65 seconds. No captions or chapter text: the product should tell the story.
2. **Copy the closest video folder** (`tasks`, `secrets`, `comments`, `cli` or `docs-review`) to `videos/<name>/`. Delete its `recording/`, `master/`, `clips/` and video. Link `assets` and `music/cave-loop.m4a` to docs-review's rather than copying them, and keep `.gitignore`. The stack scripts live in `videos/docs-review/stack`.
3. **Write `demo.json`.**
   - Give each cast member a `kind`. Each bot needs its `provider` (`claude`, `gemini`, `codex`) for the logo, and its `mcpClient` for the badge.
   - Split the story into takes by window: a browser take for each continuous stretch in the app, and a terminal take for a live coding agent.
   - Give important clicks an `id`. Set `pace: "slow"` on the moment the video is about and `"fast"` on repeats.
   - Set `camera: "wide"` on navigation.
   - Use `camera: "window"` to bring the whole app close (for a moment that spans panels, such as a thread beside a doc). Avoid fixed zooms: they cut panels mid-word. `follow` already sizes the shot so the element fits whole.
   - Put the drafts' text in `content/`.
   - For product areas without their own step (tasks, secrets…), use `agent-call` with the MCP tool, and `save` to reuse an id later (`{saved.task.id}`).
   - Add `visit` on a browser take whose story clicks a section's nav link, so it lands on the list and not on a page from an earlier take.
   - Look at the app before you script it: take screenshots, list `aria-label`s with `agent-browser snapshot -i`, and read each control's `textContent`. A control's text often includes its icon's name (a menu item reads `CommentComment`, a project `Foldercheckout`).
4. **Start the stack.** Run `stack/start-cave.sh` with `CAVE_REPO` pointing at a cave-monorepo checkout. Sign the owner in through the local GitHub emulator in the `kevin` agent-browser session, then run `stack/start-helpers.sh`. Set agent-browser to a 1440 × 810 viewport at 2× scale:

   ```bash
   export AGENT_BROWSER_ARGS="--ignore-certificate-errors
   --force-device-scale-factor=2
   --window-size=1440,953"
   ```

5. **Seed.** `seed <spec>` can be re-run safely. Check that its output lists every cast member and the channel.
6. **Record.** `record <spec>`. Read `recording/log.json`: every `click` and `type` should have a `box`, and no step should take far longer than the others. Re-record a bad take with `--take <id>`.
7. **Render a preview, then the full video.**
   - Run `render <spec> --seconds 8` and look at a few frames.
   - Run `render <spec>` for the whole video.
   - Make a contact sheet and look at it:

     ```bash
     ffmpeg -i master/silent.mp4 -vf "fps=1/4,scale=480:-1,tile=4x4" -frames:v 1 sheet.png
     ```
8. **Check for flicker** before calling it done. A one-frame jump in brightness means the camera or the retime dropped a frame:

   ```bash
   ffmpeg -i master/silent.mp4 -vf "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null - 2>/dev/null | grep -o 'YAVG=[0-9.]*'
   ```

   Look for a single frame that differs from both neighbours by more than about 5. Small wiggles where the app itself animates are fine.

   Also look at frames at every zoom-in (1 fps contact sheets of each half). Text cut off at the frame's edge means a step needs `camera: "window"` or `"hold"`.
9. **Score it.** `song <spec> music/<song>`. Only commit music you have the rights to use; `videos/docs-review/music/generate.py` makes an original loop.
10. **Publish it on the releases page** (getcave.ai/releases, in cave-monorepo's `client/site`).
    - Add a `release` section to the spec: a poster time and 3 or 4 stills, each just after a step that shows one thing the feature makes possible. Crop stills whose content sits in a corner (see the package README).
    - Run `release <spec> --out <cave-monorepo>/client/site/public/releases`, then look at every screenshot and the poster. Move a still with `after` if it caught a crossfade, a menu closing or the wrong step.
    - Add an entry to `client/site/src/lib/releases.ts`, newest first: a title, a two-sentence summary of the story, tags, one feature per still (a short title, one sentence, and alt text that says what the screenshot shows), and two or three smaller changes under `alsoNew` that really shipped (check `git log`).
    - Run `bun run --cwd client/site check` and `build`, preview `/releases`, and open a pull request.
11. **Write the README** for the folder (copy a similar video's and change the story and the lengths). Then commit.

## Gotchas from recording Cave

- **Doc comment channel:** a doc's comment channel is `chnl_doc_<doc id without "doc_">`. A draft's message is `msg_<draftId>`, and its discussion is that message's thread.
- **Revisions:** a draft revision is rebased onto the current doc. Build it from the doc as it is now (`replaceSection`), not from the original content, or it undoes drafts already applied.
- **Draft order:** drafts list in the order they arrive. Use `after` so scripted agents wait for the live agent's draft.
- **Thread composer:** it doesn't send on Enter. Click "Send message".
- **Hover-only buttons:** these need the pointer to enter fresh, and the reactions popup can cover them. Use `approach: "above"`, plus `thenVisible` or `thenUrlContains` so the recorder checks the click and retries.
- **Channel membership:** the owner must be a member of the channel, or the composer is replaced by "Join channel". The seed joins everyone.
- **Live takes:** the live Claude Code take is worded differently every time. Keep a `fallback` so `--skip-live` still tells the same story.
- **Restarts:** the machine running the stack can restart. Rerun the stack scripts with their output redirected to a file, or the agent-browser daemon holds the pipe open.
- **Secrets:** never commit `.demo/state.json`, browser state files, or any token.
- **Stale browser:** after a seed creates a channel, a long-running `kevin` session can still show "Join #channel". Close it and reopen it with `--state stack/kevin-state.json` before recording. Also check that `innerWidth × innerHeight` is 1440 × 810; the window can drift.
- **Daily tips:** turn off "Show a daily tip" in Settings → Appearance for the owner, or the tip card covers the bottom right of every take.
- **Claude Code in tmux:** run `tmux set -g focus-events on` (the helper script does), or Claude Code prints a tmux warning under its spinner. Its end of turn reads `✻ <verb> for 18s · done 12:32 PM`; match `✻ .* · done [0-9]`. Allow the shell commands it needs with `--allowedTools`, or it stops at a permission prompt off camera.
- **Live takes that change files:** restore them in the take's `terminal.command` (for example `cp ~/.demo-env.local .env.local && clear && claude …`), so each take starts the same.
- **After a restart:** the terminal page's `node_modules` and the tmux server are gone. `start-helpers.sh` reinstalls the first; reload the `term` session's page to start tmux.
