const logits = { A: 2.0, B: 1.0, C: 0.0, D: -1.0 };

function softmax(scores, temperature) {
  if (temperature <= 0) {
    const best = Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0];
    return { [best]: 1.0 };
  }
  const entries = Object.entries(scores).map(([k, v]) => [k, v / temperature]);
  const top = Math.max(...entries.map(([, v]) => v));
  const exps = entries.map(([k, v]) => [k, Math.exp(v - top)]);
  const total = exps.reduce((sum, [, v]) => sum + v, 0);
  return Object.fromEntries(exps.map(([k, v]) => [k, v / total]));
}

function topP(probs, threshold) {
  const ranked = Object.entries(probs).sort((a, b) => b[1] - a[1]);
  const kept = [];
  let acc = 0;
  for (const [token, prob] of ranked) {
    kept.push([token, prob]);
    acc += prob;
    if (acc >= threshold) break;
  }
  const total = kept.reduce((s, [, p]) => s + p, 0);
  return kept.map(([t, p]) => [t, p / total]);
}

const cold = topP(softmax(logits, 0.5), 0.9);
console.log('T=0.5 top-p=0.9:', cold.map(([t, p]) => `${t}=${p.toFixed(4)}`).join(' '));
let acc = 0;
for (const [token, prob] of cold) {
  acc += prob;
  if (acc > 0.5) {
    console.log('r=0.5 采样结果:', token);
    break;
  }
}
