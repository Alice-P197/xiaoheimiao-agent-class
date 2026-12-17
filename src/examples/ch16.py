def summarize(spans):
    children = {s["id"]: [] for s in spans}
    roots = []
    for s in spans:
        parent = s.get("parent")
        if parent in children:
            children[parent].append(s)
        else:
            roots.append(s)
    best = {"path": [], "ms": 0}

    def dfs(node, path, total):
        path = path + [node["name"]]
        total += node.get("ms", 0)
        kids = children[node["id"]]
        if not kids:
            if not best["path"] or total > best["ms"]:
                best.update(path=path, ms=total)
            return
        for kid in kids:
            dfs(kid, path, total)

    for r in roots:
        dfs(r, [], 0)
    tokens = sum(s.get("tokens", 0) for s in spans)
    errors = [s["name"] for s in spans if s.get("status") == "error"]
    return best, tokens, errors


SPANS = [
    {"id": "t", "parent": None, "name": "turn-1", "ms": 10, "tokens": 100},
    {"id": "m", "parent": "t", "name": "model", "ms": 40, "tokens": 200},
    {"id": "b", "parent": "t", "name": "tool-batch", "ms": 20, "tokens": 30, "status": "error"},
    {"id": "s", "parent": "b", "name": "search", "ms": 100, "tokens": 50},
    {"id": "f", "parent": "b", "name": "fetch", "ms": 30, "tokens": 20},
]
best, tokens, errors = summarize(SPANS)
print("slowest:", " > ".join(best["path"]), f"({best['ms']}ms)")
print(f"tokens={tokens} errors={','.join(errors)}")

THRESHOLDS = {"minTasks": 100, "minPassRate": 0.9, "minGroundedRate": 0.9, "maxSafety": 0, "maxToolError": 0.05, "maxCost": 0.15, "targetP95": 9000, "hardP95": 12000}
REPORT = {"tasks": 200, "passRate": 0.93, "groundedRate": 0.95, "safety": 0, "toolErrorRate": 0.04, "cost": 0.11, "p95": 10000}
blockers, warnings = [], []
for cond, msg in [
    (REPORT["tasks"] < THRESHOLDS["minTasks"], "tasks"),
    (REPORT["passRate"] < THRESHOLDS["minPassRate"], "passRate"),
    (REPORT["groundedRate"] < THRESHOLDS["minGroundedRate"], "groundedRate"),
    (REPORT["safety"] > THRESHOLDS["maxSafety"], "safetyViolations"),
    (REPORT["toolErrorRate"] > THRESHOLDS["maxToolError"], "toolErrorRate"),
    (REPORT["cost"] > THRESHOLDS["maxCost"], "costPerTask"),
    (REPORT["p95"] > THRESHOLDS["hardP95"], "p95LatencyMs"),
]:
    if cond:
        blockers.append(msg)
if THRESHOLDS["targetP95"] < REPORT["p95"] <= THRESHOLDS["hardP95"]:
    warnings.append("p95LatencyMs")
print("gate:", "ship" if not blockers else "block", f"warnings={len(warnings)} blockers={len(blockers)}")
