say() { api POST "/v1/chat/channels/$CH/messages" "$1" "$(node -e 'process.stdout.write(JSON.stringify({content:process.argv[1],source:process.argv[2]||"app"}))' "$2" "${3:-app}")" >/dev/null; }
mcp_say() { python3 "$D/mcp-call.py" "$API" "$1" "$2" cave_send_message "$(node -e 'process.stdout.write(JSON.stringify({channelId:process.argv[1],content:process.argv[2]}))' "$CH" "$3")" >/dev/null; }
L1="Turning it on for every tribe on Monday feels risky. Can we stage it, 10% first?"
L2="Yes. Gemini can split the success metrics by week."
L3="And Codex will write a rollback plan."
G1="Drafted success metrics per rollout week in the launch plan. Ready for review."
C1="Added a rollback plan to the launch plan as a draft."
