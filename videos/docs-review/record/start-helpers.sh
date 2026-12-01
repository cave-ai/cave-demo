#!/usr/bin/env bash
# Recording helpers on top of stack.sh: logo server, terminal window, browser sessions.
D="$(cd "$(dirname "$0")" && pwd)"; . "$D/env.sh"
cd "${CAVE_REPO:?Set CAVE_REPO to your cave-monorepo checkout}"
pgrep -f "avatars/serve.py" >/dev/null || (nohup python3 $D/avatars/serve.py $D/avatars >/tmp/cave-logs/avatars.log 2>&1 &)
bunx portless alias bot-avatars 7690 >/dev/null 2>&1
pgrep -f "http.server 7681" >/dev/null || (cd $D/term && nohup python3 -m http.server 7681 --bind 127.0.0.1 >/tmp/cave-logs/term-http.log 2>&1 &)
pgrep -f "term/server.py" >/dev/null || (cd $D/term && nohup python3 server.py tmux new-session -A -s cc -c "$HOME/launch-notes" >/tmp/cave-logs/term-ws.log 2>&1 &)
sleep 1.5
AGENT_BROWSER_SESSION=kevin agent-browser close >/dev/null 2>&1
AGENT_BROWSER_SESSION=kevin agent-browser --state $D/kevin-state.json open "$APP/tribe/cave/chat/$CH" >/dev/null 2>&1
AGENT_BROWSER_SESSION=term agent-browser close >/dev/null 2>&1
AGENT_BROWSER_SESSION=term agent-browser open http://127.0.0.1:7681/index.html >/dev/null 2>&1
sleep 3
tmux set -g status off; tmux set -g escape-time 0
tmux send-keys -t cc "cd ~/launch-notes && PS1='\\$ ' && clear" Enter
AGENT_BROWSER_SESSION=kevin agent-browser get url
curl -sk -o /dev/null -w "avatars %{http_code}\n" https://bot-avatars.localhost/gemini.svg
