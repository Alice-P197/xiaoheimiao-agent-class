SCRIPT = [
    {"call": "lookup_order", "args": {"id": "A-1042"}},
    {"call": "refund", "args": {"orderId": "A-1042", "amount": 59}},
    {"say": "订单已签收，退款需人工确认。"},
]
POLICY = {
    "lookup_order": lambda call: "allow",
    "refund": lambda call: "ask",
    "default": lambda call: "deny",
}


async def approve(call):
    return call["name"] != "refund"


async def run_kernel(task, tools, max_turns=4):
    messages = [{"role": "user", "content": task}]
    trace = []
    for turn in range(1, max_turns + 1):
        step = SCRIPT[turn - 1] if turn <= len(SCRIPT) else {"say": ""}
        if "call" not in step:
            messages.append({"role": "assistant", "content": step["say"]})
            trace.append({"turn": turn, "type": "assistant", "content": step["say"]})
            return {"status": "final", "answer": step["say"], "turns": turn, "trace": trace, "messages": messages}
        name, args = step["call"], step["args"]
        call = {"id": f"call_{turn}", "name": name, "args": args}
        messages.append({"role": "assistant", "content": "", "toolCalls": [call]})
        decision = POLICY.get(name, POLICY["default"])(call)
        if decision == "ask":
            decision = "allow" if await approve(call) else "deny"
        if decision == "deny":
            obs = {"ok": False, "error": "权限拒绝"}
        elif name not in tools:
            obs = {"ok": False, "error": f"未知工具: {name}"}
        else:
            obs = {"ok": True, "data": await tools[name](args)}
        trace.append({"turn": turn, "type": "tool", "name": name, "decision": decision, "ok": obs["ok"], "observation": obs})
        messages.append({"role": "tool", "name": name, "content": __import__("json").dumps(obs, ensure_ascii=False)})
    return {"status": "max_turns", "answer": None, "turns": max_turns, "trace": trace, "messages": messages}


async def lookup_order(args):
    return {"id": args["id"], "status": "delivered"}


async def refund(args):
    return {"refunded": True}


async def main():
    result = await run_kernel("订单 A-1042 能退款吗", {"lookup_order": lookup_order, "refund": refund})
    for event in result["trace"]:
        if event["type"] == "tool":
            print(f"tool {event['name']} -> decision={event['decision']} ok={'true' if event['ok'] else 'false'}")
    print("status=" + result["status"], "| turns=" + str(result["turns"]), "| answer=" + result["answer"])


import asyncio

asyncio.run(main())
