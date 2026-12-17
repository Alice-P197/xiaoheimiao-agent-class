import asyncio


def create_executor(fn):
    cache = {}

    async def run(key, payload):
        if key not in cache:
            async def call():
                try:
                    return await fn(payload)
                except Exception:
                    cache.pop(key, None)
                    raise

            cache[key] = asyncio.ensure_future(call())
        return await cache[key]

    return run


def clip(text, max_chars, head_ratio=0.6):
    chars = list(text)
    if len(chars) <= max_chars:
        return text
    head = int(max_chars * head_ratio)
    tail = max_chars - head
    removed = len(chars) - head - tail
    return "".join(chars[:head]) + f"\n…[截断 {removed} 字符]…\n" + ("".join(chars[-tail:]) if tail else "")


async def main():
    calls = 0

    async def charge(payload):
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.02)
        return {"id": f"R-{calls}", "amount": payload["amount"]}

    run = create_executor(charge)
    a, b = await asyncio.gather(run("k1", {"amount": 59}), run("k1", {"amount": 59}))
    print(f"same key: {a['id']} {b['id']} | executed={calls}")
    c = await run("k2", {"amount": 10})
    print(f"new key: {c['id']} | executed={calls}")
    text = "头" * 6 + "中" * 20 + "尾" * 6
    print("clip:", clip(text, 16, 0.5).replace("\n", " / "))


asyncio.run(main())
