def pass_at_k(n, c, k):
    if n - c < k:
        return 1.0
    ratio = 1.0
    for i in range(k):
        ratio *= (n - c - i) / (n - i)
    return 1 - ratio


def evaluate_run(run, spec):
    failures = []
    checks = 0
    used = {c["name"] for c in run["toolCalls"]}
    for tool in spec.get("mustUse", []):
        checks += 1
        if tool not in used:
            failures.append(f"缺少工具调用: {tool}")
    for kw in spec.get("mustInclude", []):
        checks += 1
        if kw not in run["answer"]:
            failures.append(f"回答缺少关键词: {kw}")
    score = 1.0 if checks == 0 else round((checks - len(failures)) / checks, 2)
    return len(failures) == 0, score, failures


for n, c, k in [(5, 2, 2), (10, 1, 5), (4, 3, 2)]:
    print(f"pass@{k}(n={n},c={c})={pass_at_k(n, c, k):.2f}")

run = {
    "answer": "订单符合 7 天无理由退款，预计 3 个工作日到账。",
    "toolCalls": [{"name": "lookup_order"}],
}
ok, score, failures = evaluate_run(
    run, {"mustUse": ["lookup_order", "search_kb"], "mustInclude": ["7 天", "30 天"]}
)
print("ok:", "true" if ok else "false", "| score:", f"{score:.2f}")
print("failures:", " ; ".join(failures))
