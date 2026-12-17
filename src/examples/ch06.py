def assemble(system, task, evidence, memories, history, budget):
    used = len(system) + len(task)
    picked, omitted = [], []
    for e in sorted(evidence, key=lambda x: -x["score"]):
        if used + len(e["text"]) <= budget:
            picked.append(e["id"])
            used += len(e["text"])
        else:
            omitted.append(e["id"])
    mem_ok = []
    for m in memories:
        if used + len(m) <= budget:
            mem_ok.append(m)
            used += len(m)
    hist_ok = []
    for h in reversed(history):
        if used + len(h) <= budget:
            hist_ok.append(h)
            used += len(h)
    hist_ok.reverse()
    return picked, omitted, mem_ok, hist_ok, used


evidence = [
    {"id": "e1", "text": "甲" * 10, "score": 0.5},
    {"id": "e2", "text": "乙" * 20, "score": 0.9},
    {"id": "e3", "text": "丙" * 15, "score": 0.7},
]
picked, omitted, mem, hist, used = assemble(
    "规则", "分析退款", evidence, ["偏好简洁", "历史备注"], ["旧一", "旧二二", "最新"], 50
)
print("evidence:", ",".join(picked), "| omitted:", ",".join(omitted))
print("memories:", len(mem), "| history:", "|".join(hist))
print("used:", used)
