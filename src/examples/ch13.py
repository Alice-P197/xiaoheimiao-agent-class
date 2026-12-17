def check_budget(used, limits):
    reasons = []
    if used["tokens"] > limits["tokens"]:
        reasons.append("tokens_exceeded")
    if used["cost"] > limits["cost"]:
        reasons.append("cost_exceeded")
    if used["tools"] > limits["tools"]:
        reasons.append("tool_calls_exceeded")
    return reasons


def aggregate_votes(votes, quorum=0.5, min_votes=2):
    groups, total = {}, 0.0
    for v in votes:
        w = max(0.0, v.get("confidence", 1.0))
        groups.setdefault(v["choice"], [0.0, 0])
        groups[v["choice"]][0] += w
        groups[v["choice"]][1] += 1
        total += w
    if len(votes) < min_votes:
        return {"decision": None, "consensus": False, "reason": "insufficient_votes"}
    if total <= 0:
        return {"decision": None, "consensus": False, "reason": "no_weight"}
    top = max(groups.items(), key=lambda kv: (kv[1][0], kv[1][1], -ord(kv[0][0])))
    share = top[1][0] / total
    if share >= quorum:
        return {"decision": top[0], "consensus": True, "reason": "ok", "share": share}
    return {"decision": None, "consensus": False, "reason": "no_quorum", "share": share}


reasons = check_budget({"tokens": 122000, "cost": 0.6, "tools": 12}, {"tokens": 120000, "cost": 1.0, "tools": 30})
print("budget reasons:", ",".join(reasons))
result = aggregate_votes(
    [{"choice": "A", "confidence": 1}, {"choice": "A", "confidence": 1}, {"choice": "B", "confidence": 3}],
    quorum=0.6,
)
print("vote:", result["decision"], "| consensus:", "true" if result["consensus"] else "false", "| share:", f"{result['share']:.2f}")
