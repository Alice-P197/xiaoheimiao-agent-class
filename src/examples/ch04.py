import asyncio
import json


def validate(args, schema):
    for key in schema.get("required", []):
        if key not in args or args[key] is None:
            return f"缺少 {key}"
    if "amount" in args and not isinstance(args["amount"], (int, float)):
        return "amount 应为 number"
    return None


async def lookup_order(args):
    await asyncio.sleep(0.02)
    return {"status": "delivered", "days": 3}


async def check_policy(args):
    await asyncio.sleep(0.01)
    return {"eligible": args["days"] <= 7}


async def main():
    schemas = {
        "lookup_order": {"required": ["id"]},
        "check_policy": {"required": ["days"]},
    }
    handlers = {"lookup_order": lookup_order, "check_policy": check_policy}
    calls = [
        {"id": "c1", "name": "lookup_order", "args": {"id": "A-1042"}},
        {"id": "c2", "name": "check_policy", "args": {"days": 3}},
    ]

    async def run(call):
        schema = schemas.get(call["name"])
        if schema is None:
            return f"未知工具: {call['name']}"
        problem = validate(call["args"], schema)
        if problem:
            return f"参数校验失败: {problem}"
        data = await handlers[call["name"]](call["args"])
        return data

    results = await asyncio.gather(*(run(c) for c in calls))
    order, policy = results
    print(f"results: lookup_order={order['status']} | check_policy eligible={'true' if policy['eligible'] else 'false'}")
    problem = validate({}, schemas["check_policy"])
    print(f"invalid: 参数校验失败: {problem}")
    print("unknown:", await run({"name": "ghost", "args": {}}))


asyncio.run(main())
