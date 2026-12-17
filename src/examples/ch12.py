import json


def make_router(tools):
    def handle(msg):
        if msg.get("jsonrpc") != "2.0" or "method" not in msg:
            return {"jsonrpc": "2.0", "id": msg.get("id"), "error": {"code": -32600, "message": "Invalid Request"}}
        if "id" not in msg:
            return None
        mid, method, params = msg["id"], msg["method"], msg.get("params", {})
        if method == "initialize":
            return {"jsonrpc": "2.0", "id": mid, "result": {
                "protocolVersion": params.get("protocolVersion", "2025-06-18"),
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "demo", "version": "1.0.0"},
            }}
        if method == "tools/list":
            return {"jsonrpc": "2.0", "id": mid, "result": {"tools": [{"name": n} for n in tools]}}
        if method == "tools/call":
            name = params.get("name")
            if name not in tools:
                return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32602, "message": f"未知工具: {name}"}}
            try:
                out = tools[name](params.get("arguments", {}))
                text = out if isinstance(out, str) else json.dumps(out, ensure_ascii=False)
                return {"jsonrpc": "2.0", "id": mid, "result": {"content": [{"type": "text", "text": text}], "isError": False}}
            except Exception as exc:
                return {"jsonrpc": "2.0", "id": mid, "result": {"content": [{"type": "text", "text": str(exc)}], "isError": True}}
        return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": f"Method not found: {method}"}}

    return handle


handle = make_router({"add": lambda a: a["a"] + a["b"], "boom": lambda a: 1 / 0})
init = handle({"jsonrpc": "2.0", "id": 1, "method": "initialize"})["result"]
print("initialize:", init["protocolVersion"], init["serverInfo"]["name"])
print("tools:", ",".join(t["name"] for t in handle({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})["result"]["tools"]))
call = handle({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "add", "arguments": {"a": 3, "b": 4}}})["result"]
print("call add:", call["content"][0]["text"], "| isError:", "true" if call["isError"] else "false")
unknown = handle({"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "ghost"}})
print("unknown tool:", unknown["error"]["code"], unknown["error"]["message"])
boom = handle({"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {"name": "boom"}})["result"]
print("boom isError:", "true" if boom["isError"] else "false")
print("unknown method:", handle({"jsonrpc": "2.0", "id": 6, "method": "ping"})["error"]["code"])
print("notification:", "null" if handle({"jsonrpc": "2.0", "method": "notifications/initialized"}) is None else "resp")
