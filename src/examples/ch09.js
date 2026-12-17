function passAtK(n, c, k) {
  if (n - c < k) return 1.0;
  let ratio = 1.0;
  for (let i = 0; i < k; i += 1) ratio *= (n - c - i) / (n - i);
  return 1 - ratio;
}

function evaluateRun(run, spec) {
  const failures = [];
  let checks = 0;
  const used = new Set(run.toolCalls.map((c) => c.name));
  for (const tool of spec.mustUse ?? []) {
    checks += 1;
    if (!used.has(tool)) failures.push(`缺少工具调用: ${tool}`);
  }
  for (const kw of spec.mustInclude ?? []) {
    checks += 1;
    if (!run.answer.includes(kw)) failures.push(`回答缺少关键词: ${kw}`);
  }
  const score = checks === 0 ? 1.0 : Number(((checks - failures.length) / checks).toFixed(2));
  return { ok: failures.length === 0, score, failures };
}

for (const [n, c, k] of [[5, 2, 2], [10, 1, 5], [4, 3, 2]]) {
  console.log(`pass@${k}(n=${n},c=${c})=${passAtK(n, c, k).toFixed(2)}`);
}

const run = {
  answer: '订单符合 7 天无理由退款，预计 3 个工作日到账。',
  toolCalls: [{ name: 'lookup_order' }],
};
const result = evaluateRun(run, { mustUse: ['lookup_order', 'search_kb'], mustInclude: ['7 天', '30 天'] });
console.log(`ok: ${result.ok} | score: ${result.score.toFixed(2)}`);
console.log('failures:', result.failures.join(' ; '));
