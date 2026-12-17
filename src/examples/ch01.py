import math

logits = {"A": 2.0, "B": 1.0, "C": 0.0, "D": -1.0}


def softmax(scores, temperature):
    if temperature <= 0:
        best = max(scores, key=scores.get)
        return {best: 1.0}
    scaled = {k: v / temperature for k, v in scores.items()}
    top = max(scaled.values())
    exps = {k: math.exp(v - top) for k, v in scaled.items()}
    total = sum(exps.values())
    return {k: v / total for k, v in exps.items()}


def top_p(probs, threshold):
    ranked = sorted(probs.items(), key=lambda kv: kv[1], reverse=True)
    kept, acc = [], 0.0
    for token, prob in ranked:
        kept.append((token, prob))
        acc += prob
        if acc >= threshold:
            break
    total = sum(p for _, p in kept)
    return [(t, p / total) for t, p in kept]


cold = top_p(softmax(logits, 0.5), 0.9)
print("T=0.5 top-p=0.9:", " ".join(f"{t}={p:.4f}" for t, p in cold))
acc = 0.0
for token, prob in cold:
    acc += prob
    if acc > 0.5:
        print("r=0.5 采样结果:", token)
        break
