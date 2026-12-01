"""Minimal MCP client: start a session as a named client, then call one tool."""
import json, sys, urllib.request, ssl
API, KEY, CLIENT, TOOL = sys.argv[1:5]
ARGS = json.loads(sys.argv[5]) if len(sys.argv) > 5 and TOOL != "list" else None
ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
sid = None
def rpc(body):
    global sid
    h = {"Authorization": f"Bearer {KEY}", "content-type": "application/json", "accept": "application/json, text/event-stream", "mcp-protocol-version": "2025-03-26"}
    if sid: h["mcp-session-id"] = sid
    r = urllib.request.urlopen(urllib.request.Request(f"{API}/mcp", json.dumps(body).encode(), h), context=ctx)
    sid = r.headers.get("mcp-session-id") or sid
    t = r.read().decode()
    return json.loads(t) if t.strip() else None
rpc({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26", "capabilities": {}, "clientInfo": {"name": CLIENT, "version": "1.0"}}})
rpc({"jsonrpc": "2.0", "method": "notifications/initialized"})
if TOOL == "list":
    for t in rpc({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})["result"]["tools"]:
        if t["name"] in sys.argv[5:]: print(t["name"], json.dumps(t["inputSchema"]["properties"])[:900])
else:
    print(json.dumps(rpc({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": TOOL, "arguments": ARGS}}))[:500])
