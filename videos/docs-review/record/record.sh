#!/usr/bin/env bash
# Chat -> Claude Code (real session) -> Gemini + Codex report back -> doc review, three drafts applied.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"; . "$D/env.sh"; cd "$D"; . ./chat-lines.sh
q() { ab "$@" >/dev/null; }
pos() { ab eval "(()=>{const e=$1;if(!e)return 'none';const r=e.getBoundingClientRect();return Math.round(r.x+r.width/2)+' '+Math.round(r.y+r.height/2)})()" | tr -d '"'; }
click() { q mouse down; q mouse up; }
glide() { q mouse move "$1" "$2" --duration "${3:-700}" --human --seed 7; }
now() { date +%s.%N; }
mk() { printf '%s %.2f %s\n' "$1" "$(echo "$(now) - $T0" | bc)" "${2:-}" >> "$MARKS"; }
args() { node -e 'const fs=require("fs");process.stdout.write(JSON.stringify({docId:process.argv[1],content:fs.readFileSync(process.argv[2],"utf8"),title:process.argv[3],note:process.argv[4]}))' "$@"; }
card() { echo "document.querySelector('article[aria-label=\"Comment by $1\"]')"; }
apply_btn() { echo "document.querySelector('article[aria-label=\"Comment by $1\"] button[aria-label=\"Apply draft\"]')"; }

if [ -z "${ONLY_C:-}" ]; then
tmux send-keys -t cc C-c; sleep 0.4; tmux send-keys -t cc C-c; sleep 1.5
tmux send-keys -t cc "clear" Enter; sleep 0.4
tmux send-keys -t cc 'claude --mcp-config .mcp.json --allowedTools "mcp__cave"' Enter
bash $D/reset.sh; DOC=$(cat doc.id)
export AGENT_BROWSER_SESSION=kevin
q open "$APP/tribe/cave/chat/$CH"; q wait 5000
for i in 1 2 3; do [ "$(ab eval "document.querySelectorAll('[contenteditable=true]').length")" = "1" ] && break; q reload; q wait 6000; done
q mouse move 1000 420

# ---- take A: the question bounces around the team
MARKS=../edit/marks/marksA.txt; : > $MARKS
ab record start "$D/../edit/takes/a.mp4" --cursor --fps 30 | tail -1; T0=$(now); mk start
q wait 1300; say "$JAMES_KEY" "$L1"; mk l1
q wait 2300; say "$MAYA_KEY" "$L2"; mk l2
q wait 1700; say "$JAMES_KEY" "$L3"; mk l3
q wait 1300
read -r X Y < <(pos "document.querySelector('[contenteditable=true]')")
glide "$X" "$Y" 600; click; mk focus; q wait 250
for w in "Great. " "I'll " "have " "Claude " "stage " "the " "rollout."; do q keyboard type "$w"; done
mk typed; q wait 200
read -r X Y < <(pos "document.querySelector('button[aria-label=\"Send message\"]')")
glide "$X" "$Y" 400; q wait 120; click; mk sent
q wait 1600; mk end
ab record stop | tail -1

# ---- take B: Claude Code, for real. Gemini and Codex work in parallel (their colleagues' agents).
export AGENT_BROWSER_SESSION=term
MARKS=../edit/marks/marksB.txt; : > $MARKS
PROMPT="Catch up on #launch in Cave and draft the rollout change in the launch plan. Only touch the Rollout section, then tell the channel in one line."
ab record start "$D/../edit/takes/b.mp4" --fps 30 | tail -1; T0=$(now); mk start
sleep 1.2
for ((i=0; i<${#PROMPT}; i++)); do tmux send-keys -t cc -l "${PROMPT:$i:1}"; sleep 0.018; done
mk typed; sleep 0.5; tmux send-keys -t cc Enter; mk sent
( for i in $(seq 150); do sleep 1; [ "$(api GET "/v1/docs/$DOC/drafts" "$KEVIN_KEY" | grep -o '"name":"Claude Code"' | wc -l)" != 0 ] && break; done; sleep 1; python3 mcp-call.py "$API" "$GEMINI_KEY" gemini-cli cave_propose_doc_draft "$(args "$DOC" content/gemini.md 'Success metrics for a staged rollout' 'Measured per rollout week, so week 1 counts only the first 10%.')" >/dev/null
  sleep 2; python3 mcp-call.py "$API" "$CODEX_KEY" codex-mcp-client cave_propose_doc_draft "$(args "$DOC" content/codex.md 'Add a rollback plan' 'What we do if the first 10% goes wrong.')" >/dev/null ) &
for i in $(seq 120); do sleep 1; [ "$(api GET "/v1/docs/$DOC/drafts" "$KEVIN_KEY" | grep -o '"name":"Claude Code"' | wc -l)" != 0 ] && break; done; mk draft
for i in $(seq 90); do sleep 1; tmux capture-pane -t cc -p | grep -Eq "^✻ .* for [0-9]+" && break; done; mk done
sleep 2.5; mk end
ab record stop | tail -1
wait

fi
DOC=$(cat doc.id)
export AGENT_BROWSER_SESSION=kevin
if [ -n "${ONLY_C:-}" ]; then q open "$APP/tribe/cave/chat/$CH"; q wait 5000; q mouse move 1000 420; fi
# ---- take C: report back in chat, quick checks in Docs, then Gemini's draft is discussed and applied in chat
export AGENT_BROWSER_SESSION=kevin
MARKS=../edit/marks/marksC.txt; : > $MARKS
apply() {
  local who="$1" X Y
  read -r X Y < <(pos "$(apply_btn "$who")"); glide "$((X + 160))" "$((Y - 70))" 350; glide "$X" "$Y" 280; q wait 250; click; mk "apply_$who" "$X $Y"; q wait 1000
}
open_card() {
  local who="$1" X Y
  q mouse move 1100 520
  for i in $(seq 8); do
    read -r X Y < <(pos "$(card "$who")")
    [ "$Y" != "" ] && [ "$Y" -le 600 ] && [ "$Y" -ge 120 ] && break
    if [ "$Y" -gt 600 ]; then q mouse wheel 220; else q mouse wheel -220; fi; sleep 0.25
  done
  q wait 300; read -r X Y < <(pos "$(card "$who")")
  glide "$X" "$Y" 550; q wait 120; click; q wait 550
  [ "$(pos "$(apply_btn "$who")")" = "none" ] && { read -r X Y < <(pos "$(card "$who")"); q mouse move "$X" "$Y"; click; q wait 550; }
  mk "open_$who" "$X $Y"; glide 980 "$(( Y > 560 ? Y - 260 : Y + 260 ))" 350; q wait 1100
}
ab record start "$D/../edit/takes/c.mp4" --cursor --fps 30 | tail -1; T0=$(now); mk start
q wait 1300; mcp_say "$GEMINI_KEY" gemini-cli "$G1"; mk g1
q wait 1200; mcp_say "$CODEX_KEY" codex-mcp-client "$C1"; mk c1
q wait 1400
read -r X Y < <(pos "document.querySelector('nav[aria-label=\"Workspace navigation\"] a[href*=\"/docs\"]')")
glide "$X" "$Y" 700; q wait 120; click; mk docs; q wait 2600
open_card "Claude Code"; apply "Claude Code"
open_card Codex; apply Codex
# back to chat: the doc's comments, then Gemini's draft thread
read -r X Y < <(pos "document.querySelector('nav[aria-label=\"Workspace navigation\"] a[href*=\"/chat\"]')")
glide "$X" "$Y" 700; q wait 120; click; mk chatnav; q wait 2200
read -r X Y < <(pos "[...document.querySelectorAll('nav[aria-label=Channels] button')].find(b=>/Launch plan: Docs review$/.test(b.textContent.trim()))")
glide "$X" "$Y" 700; q wait 120; click; mk docchat "$X $Y"; q wait 2300
read -r X Y < <(pos "[...document.querySelectorAll('button')].find(b=>/^Open thread, \\d+ repl/.test(b.getAttribute('aria-label')||b.textContent))")
glide "$X" "$Y" 600; q wait 120; click; mk thread "$X $Y"; q wait 1600
GE=$(api GET "/v1/docs/$DOC/drafts" "$KEVIN_KEY" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{const d=JSON.parse(s).drafts.find(x=>x.author.name==="Gemini");process.stdout.write(d.id)})')
M="document.querySelector('[data-message-id=\"msg_$GE\"],[id=\"msg_$GE\"]')"
ab eval "$M.scrollIntoView({block:'center',behavior:'smooth'})" >/dev/null; q wait 900
read -r X Y < <(ab eval "(()=>{const r=$M.getBoundingClientRect();return Math.round(r.x+r.width*0.6)+' '+Math.round(r.y+30)})()" | tr -d '"')
HX=$X; HY=$Y
for try in 1 2 3; do
  glide "$HX" "$HY" 500; q wait 450
  read -r X Y < <(pos "[...document.querySelectorAll('button[aria-label=\"Open thread\"]')].filter(b=>b.getBoundingClientRect().width>0)[0]")
  [ "$X" != "none" ] && break
  glide 210 700 300
done
glide "$X" "$Y" 350; q wait 150; click; mk gthread "$X $Y"; q wait 2600
read -r X Y < <(pos "document.querySelector('[contenteditable=true]')")
glide "$X" "$Y" 600; click; mk ask; q wait 200
for w in "40% " "feels " "high " "for " "week " "1, " "it's " "a " "small " "group. " "Can " "we " "lower " "it?"; do q keyboard type "$w"; done
q wait 250
read -r X Y < <(pos "document.querySelector('button[aria-label=\"Send message\"]')")
glide "$X" "$Y" 400; q wait 120; click; mk asked; q wait 1400
glide 720 600 500
api GET "/v1/docs/$DOC/content" "$KEVIN_KEY" | python3 gemini-revise.py > gemini2.md
python3 mcp-call.py "$API" "$GEMINI_KEY" gemini-cli cave_propose_doc_draft "$(node -e 'const fs=require("fs");process.stdout.write(JSON.stringify({docId:process.argv[1],draftId:process.argv[2],content:fs.readFileSync("gemini2.md","utf8"),title:"Success metrics per week",note:"Week 1 lowered to 30%, read as a signal since the first group is small."}))' "$DOC" "$GE")" >/dev/null; mk revised
q wait 900
python3 mcp-call.py "$API" "$GEMINI_KEY" gemini-cli cave_send_message "$(node -e 'process.stdout.write(JSON.stringify({channelId:process.argv[1],threadParentMessageId:process.argv[2],content:"Good point. I lowered week 1 to 30% and noted it is a small sample, so we read it as a signal. The draft is updated."}))' "chnl_doc_${DOC#doc_}" "msg_$GE")" >/dev/null; mk replied
q wait 3200
read -r X Y < <(pos "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Apply')")
glide "$X" "$Y" 700; q wait 400; click; mk applied "$X $Y"; q wait 1500
read -r X Y < <(pos "[...document.querySelectorAll('a')].find(a=>a.textContent.trim()==='Open doc')")
glide "$X" "$Y" 700; q wait 150; click; mk finaldoc "$X $Y"; q wait 1200
glide 1180 300 800; q wait 2200; mk end
ab record stop | tail -1
sleep 3
api GET /v1/docs/$DOC/content $KEVIN_KEY | python3 -c "import json,sys;c=json.load(sys.stdin)['content'];print('applied: rollout', '10%' in c.split('## Success')[0], '| metrics', 'Week 2' in c, '| rollback', '## Rollback' in c)"
for f in A B C; do echo "== $f"; cat marks$f.txt; done
