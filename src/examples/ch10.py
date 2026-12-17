import asyncio


async def market_worker(brief):
    await asyncio.sleep(0.02)
    return {"worker": "market", "text": "市场规模 120 亿", "url": "https://example.com/m"}


async def pricing_worker(brief):
    await asyncio.sleep(0.01)
    return {"worker": "pricing", "text": "主力价格 199-299 元", "url": "https://example.com/p"}


def merge_evidence(items):
    seen, unique, duplicates = set(), [], 0
    for it in items:
        key = (it["metric"], str(it["value"]), it["url"].rstrip("/").lower())
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        unique.append(it)
    groups = {}
    for it in unique:
        groups.setdefault(it["metric"], {})
        groups[it["metric"]].setdefault(str(it["value"]), it["value"])
    conflicts = {m: list(vals.values()) for m, vals in groups.items() if len(vals) > 1}
    return duplicates, conflicts


async def main():
    findings = await asyncio.gather(market_worker("规模"), pricing_worker("定价"))
    print("findings:", " | ".join(f"{f['worker']}={f['text']}" for f in findings))
    items = [
        {"metric": "主力价格", "value": 199, "url": "https://example.com/p"},
        {"metric": "主力价格", "value": 199, "url": "https://EXAMPLE.com/p/"},
        {"metric": "主力价格", "value": 249, "url": "https://example.com/q"},
    ]
    duplicates, conflicts = merge_evidence(items)
    detail = "; ".join(f"{m} -> {', '.join(str(v) for v in vals)}" for m, vals in conflicts.items())
    print(f"duplicates: {duplicates} | conflicts: {detail}")


asyncio.run(main())
