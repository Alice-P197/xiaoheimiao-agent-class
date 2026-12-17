import re


def tokenize(text):
    lowered = text.lower()
    latin = re.findall(r"[a-z0-9]+", lowered)
    grams = []
    for run in re.findall(r"[\u4e00-\u9fff]+", lowered):
        if len(run) == 1:
            grams.append(run)
        grams.extend(run[i : i + 2] for i in range(len(run) - 1))
    return sorted(set(latin + grams))


def answer(query, chunks, top_k=2, min_score=0.25):
    q = tokenize(query)
    scored = []
    for c in chunks:
        words = set(tokenize(c["title"] + " " + c["text"]))
        hits = sum(1 for t in q if t in words)
        score = hits / len(q) if q else 0.0
        if score >= min_score:
            scored.append({**c, "score": score})
    scored.sort(key=lambda c: -c["score"])
    if not scored:
        return "资料中没有足够依据。", []
    top = scored[:top_k]
    return "根据资料：" + top[0]["text"], [(c["id"], round(c["score"], 2)) for c in top]


CHUNKS = [
    {"id": "refund-time", "title": "退款到账说明", "text": "退款到账时间：审核通过后 7 个工作日内原路退回。"},
    {"id": "invoice", "title": "发票开具", "text": "发票将在订单完成后 3 个工作日内开具。"},
    {"id": "refund-rule", "title": "退货条件", "text": "签收后 7 天内可申请无理由退货。"},
]
for query in ["退款多久到账", "今天天气怎么样"]:
    text, cites = answer(query, CHUNKS)
    print(f"Q: {query}")
    print("A:", text)
    print("citations:", ", ".join(f"{i}={s:.2f}" for i, s in cites) or "none")
