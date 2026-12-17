// @starter
// 采样策略模拟器：temperature → top-k → top-p → 按随机数 r 选 token。
// candidates: [{ token, logit }]
// 返回 { token, probability, considered: [{ token, prob }] }
// 规则：
// - temperature <= 0：贪心，选 logit 最大的第一个，probability = 1，considered 只含它
// - 否则先除以 temperature 做数值稳定的 softmax，再按概率降序（相同概率保持原顺序）
// - topK 给定时只保留前 topK 个
// - topP 给定时保留“累计概率首次 >= topP”的最小前缀（若 topP <= 0 至少保留 1 个）
// - 对保留下来的概率重新归一化
// - r 在 [0,1)：取累计概率第一个严格大于 r 的 token；若都不满足取最后一个
function sampleToken(candidates, { temperature = 1, topK, topP, r = 0.5 } = {}) {
  // TODO
  return { token: candidates[0]?.token ?? null, probability: 0, considered: [] };
}

// @solution
function softmax(logits) {
  const max = Math.max(...logits);
  const exps = logits.map((x) => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((x) => x / sum);
}

function sampleToken(candidates, { temperature = 1, topK, topP, r = 0.5 } = {}) {
  if (!candidates || candidates.length === 0) {
    return { token: null, probability: 0, considered: [] };
  }
  if (temperature <= 0) {
    let best = 0;
    for (let i = 1; i < candidates.length; i++) {
      if (candidates[i].logit > candidates[best].logit) best = i;
    }
    return { token: candidates[best].token, probability: 1, considered: [{ token: candidates[best].token, prob: 1 }] };
  }

  const probs = softmax(candidates.map((c) => c.logit / temperature));
  let items = candidates.map((c, i) => ({ token: c.token, prob: probs[i], index: i }));
  items.sort((a, b) => b.prob - a.prob || a.index - b.index);

  if (topK != null && topK > 0) items = items.slice(0, topK);

  if (topP != null) {
    let acc = 0;
    const kept = [];
    for (const item of items) {
      kept.push(item);
      acc += item.prob;
      if (topP <= 0 ? kept.length >= 1 : acc >= topP) {
        if (topP > 0) break;
        if (kept.length >= 1 && topP <= 0) break;
      }
    }
    items = kept;
  }

  const total = items.reduce((s, x) => s + x.prob, 0);
  for (const item of items) item.prob = item.prob / total;
  let acc = 0;
  let chosen = items[items.length - 1];
  for (const item of items) {
    acc += item.prob;
    if (acc > r) {
      chosen = item;
      break;
    }
  }
  return {
    token: chosen.token,
    probability: chosen.prob,
    considered: items.map((x) => ({ token: x.token, prob: x.prob })),
  };
}

// @tests
function approx(a, b, eps = 1e-9) {
  assert(Math.abs(a - b) <= eps, `期望 ${b}，实际 ${a}`);
}

const cands = [
  { token: 'A', logit: 2 },
  { token: 'B', logit: 1 },
  { token: 'C', logit: 0 },
  { token: 'D', logit: -1 },
];

await check('temperature = 0 时贪心选择最大 logit', () => {
  const r = sampleToken(cands, { temperature: 0 });
  assertEqual(r.token, 'A');
  assertEqual(r.probability, 1);
  assertEqual(r.considered.length, 1);
});

await check('低温让分布更尖锐，高温让分布更平坦', () => {
  const cold = sampleToken(cands, { temperature: 0.5 });
  const hot = sampleToken(cands, { temperature: 2 });
  assert(cold.considered[0].prob > hot.considered[0].prob, '低温下最高概率应更大');
  const sum = hot.considered.reduce((s, x) => s + x.prob, 0);
  approx(sum, 1, 1e-9);
});

await check('topK 限制候选数量并重新归一化', () => {
  const r = sampleToken(cands, { temperature: 1, topK: 2, r: 0 });
  assertEqual(r.considered.length, 2);
  approx(r.considered[0].prob + r.considered[1].prob, 1, 1e-9);
  assertEqual(r.token, r.considered[0].token);
});

await check('topP 保留累计概率达标的最小前缀', () => {
  const r = sampleToken(cands, { temperature: 1, topP: 0.7 });
  assertEqual(r.considered.map((x) => x.token).join(','), 'A,B');
  approx(r.considered[0].prob + r.considered[1].prob, 1, 1e-9);
  const narrow = sampleToken(cands, { temperature: 1, topP: 0.1 });
  assertEqual(narrow.considered.length, 1);
  assertEqual(narrow.token, 'A');
  const wide = sampleToken(cands, { temperature: 1, topP: 0.95 });
  assertEqual(wide.considered.length, 3);
});

await check('r 决定采样结果且累计概率第一个严格大于 r', () => {
  const low = sampleToken(cands, { temperature: 1, topK: 2, r: 0 });
  const mid = sampleToken(cands, { temperature: 1, topK: 2, r: 0.5 });
  const high = sampleToken(cands, { temperature: 1, topK: 2, r: 0.9999 });
  assertEqual(low.token, 'A');
  assertEqual(mid.token, 'A');
  assertEqual(high.token, 'B');
});
