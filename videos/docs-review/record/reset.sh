#!/usr/bin/env bash
# Reset demo data: fresh launch-plan doc, clean #launch with one opening message.
D="$(cd "$(dirname "$0")" && pwd)"; . "$D/env.sh"; cd "$D"
J() { node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{const d=JSON.parse(s);console.log(eval(process.argv[1]))})' "$1"; }
for id in $(api GET /v1/docs "$KEVIN_KEY" | J 'd.docs.map(x=>x.id).join(" ")'); do api DELETE "/v1/docs/$id" "$KEVIN_KEY" >/dev/null; done
docker exec cave-postgres psql -U postgres -d cave -qtAc "delete from messages where channel_id='$CH'; delete from channel_drafts; delete from channels where id like 'chnl_doc_%'"
BODY="$(node -e 'process.stdout.write(JSON.stringify({content:require("fs").readFileSync("content/doc.md","utf8"),title:"Launch plan: Docs review"}))')"
api POST /v1/docs "$KEVIN_KEY" "$BODY" | J 'd.id' > doc.id
say() { api POST "/v1/chat/channels/$CH/messages" "$1" "$(node -e 'process.stdout.write(JSON.stringify({content:process.argv[1],source:"app"}))' "$2")" >/dev/null; }
echo "doc $(cat doc.id)"
