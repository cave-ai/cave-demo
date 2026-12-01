# Copy to env.sh and fill in. env.sh is git-ignored: it holds local tokens.
# Tokens are for your LOCAL Cave only (created by the steps in ../README.md, "Re-record").
export AGENT_BROWSER_SESSION=kevin
export APP=https://cave-effect.localhost API=https://api.cave-effect.localhost
export AGENT_BROWSER_ARGS="--ignore-certificate-errors
--force-device-scale-factor=2
--window-size=1440,953"
# export AGENT_BROWSER_EXECUTABLE_PATH=/path/to/chromium   # only if agent-browser can't find Chrome

# API keys (cave_sk_...) for the three people in the chat
export KEVIN_KEY= MAYA_KEY= JAMES_KEY=
# Bot tokens (cave_bot_...) for the three agents
export CLAUDE_KEY= GEMINI_KEY= CODEX_KEY=
# The #launch channel id (chnl_...)
export CH=

ab() { agent-browser "$@"; }
api() { curl -sk -X "$1" "$API$2" -H "Authorization: Bearer $3" -H 'content-type: application/json' ${4:+--data "$4"}; }
