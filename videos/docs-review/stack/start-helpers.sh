#!/usr/bin/env bash
# Recording helpers on top of start-cave.sh: logo server, terminal window, browser sessions.
# Sign Kevin in once in the "kevin" agent-browser session and save its state to
# stack/kevin-state.json (git-ignored) with `agent-browser state save`.
D="$(cd "$(dirname "$0")" && pwd)"; APP="${APP:-https://cave-effect.localhost}"; mkdir -p /tmp/cave-logs
cd "${CAVE_REPO:?Set CAVE_REPO to your cave-monorepo checkout}"
# The browser sessions need the local certificate accepted and the 2x recording size.
export AGENT_BROWSER_ARGS="${AGENT_BROWSER_ARGS:-$(printf '%s\n' --ignore-certificate-errors --force-device-scale-factor=2 --window-size=1440,953)}"
[ -d "$D/term/node_modules" ] || (cd "$D/term" && bun install >/dev/null 2>&1)
mkdir -p "$HOME/launch-notes"
pgrep -f "avatars/serve.py" >/dev/null || (nohup python3 $D/avatars/serve.py $D/avatars >/tmp/cave-logs/avatars.log 2>&1 &)
bunx portless alias bot-avatars 7690 >/dev/null 2>&1
pgrep -f "http.server 7681" >/dev/null || (cd $D/term && nohup python3 -m http.server 7681 --bind 127.0.0.1 >/tmp/cave-logs/term-http.log 2>&1 &)
pgrep -f "server.py tmux" >/dev/null || (cd $D/term && nohup python3 server.py tmux new-session -A -s cc -c "$HOME/launch-notes" >/tmp/cave-logs/term-ws.log 2>&1 &)
sleep 1.5
AGENT_BROWSER_SESSION=kevin agent-browser close >/dev/null 2>&1
AGENT_BROWSER_SESSION=kevin agent-browser --state $D/kevin-state.json open "$APP/tribe/cave/chat" >/dev/null 2>&1
AGENT_BROWSER_SESSION=term agent-browser close >/dev/null 2>&1
AGENT_BROWSER_SESSION=term agent-browser open http://127.0.0.1:7681/index.html >/dev/null 2>&1
sleep 3
tmux set -g status off; tmux set -g escape-time 0; tmux set -g focus-events on
tmux send-keys -t cc "cd ~/launch-notes && PS1='\\$ ' && clear" Enter
AGENT_BROWSER_SESSION=kevin agent-browser get url
curl -sk -o /dev/null -w "avatars %{http_code}\n" https://bot-avatars.localhost/gemini.svg
