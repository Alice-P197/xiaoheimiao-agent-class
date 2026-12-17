// @starter
// Token 成本与预算计算器。
// usage: { inputTokens, cachedInputTokens = 0, outputTokens }
// price: { input, cachedInput = input, output }  // 单位：美元 / 百万 tokens
// 规则：
// 1. cachedInputTokens 会被裁剪到 [0, inputTokens]
// 2. cost = ((inputTokens - cached) * input + cached * cachedInput + outputTokens * output) / 1e6
// 3. calcCost 返回未四舍五入的数字
// summarizeUsage(records, price) 对多条 usage 汇总，返回：
//   { requests, inputTokens, outputTokens, cachedTokens, costUsd, avgCostUsd }
//   其中 costUsd 各条成本之和（不四舍五入），avgCostUsd = costUsd / requests（空数组时为 0）
function calcCost(usage, price) {
  // TODO
  return 0;
}

function summarizeUsage(records, price) {
  // TODO
  return { requests: 0, inputTokens: 0, outputTokens: 0, cachedTokens: 0, costUsd: 0, avgCostUsd: 0 };
}

// @solution
function calcCost(usage, price) {
  const u = usage || {};
  const p = price || {};
  const inputTokens = Math.max(0, Number(u.inputTokens) || 0);
  const outputTokens = Math.max(0, Number(u.outputTokens) || 0);
  const cached = Math.min(inputTokens, Math.max(0, Number(u.cachedInputTokens) || 0));
  const inputPrice = Number(p.input) || 0;
  const cachedPrice = p.cachedInput != null ? Number(p.cachedInput) : inputPrice;
  const outputPrice = Number(p.output) || 0;
  return ((inputTokens - cached) * inputPrice + cached * cachedPrice + outputTokens * outputPrice) / 1e6;
}

function summarizeUsage(records, price) {
  const list = Array.isArray(records) ? records : [];
  const totals = { requests: list.length, inputTokens: 0, outputTokens: 0, cachedTokens: 0, costUsd: 0, avgCostUsd: 0 };
  for (const u of list) {
    const input = Math.max(0, Number(u.inputTokens) || 0);
    const cached = Math.min(input, Math.max(0, Number(u.cachedInputTokens) || 0));
    totals.inputTokens += input;
    totals.outputTokens += Math.max(0, Number(u.outputTokens) || 0);
    totals.cachedTokens += cached;
    totals.costUsd += calcCost(u, price);
  }
  totals.avgCostUsd = totals.requests > 0 ? totals.costUsd / totals.requests : 0;
  return totals;
}

// @tests
function approxCost(a, b, eps = 1e-9) {
  assert(Math.abs(a - b) <= eps, `期望 ${b}，实际 ${a}`);
}
const p = { input: 2, cachedInput: 0.5, output: 8 };

await check('基础输入/输出计费', () => {
  const c = calcCost({ inputTokens: 1_000_000, outputTokens: 500_000 }, p);
  approxCost(c, 2 + 4);
});

await check('缓存命中的输入 token 按缓存价计费', () => {
  // 1M 输入中 600k 命中缓存：400k*2 + 600k*0.5 = 800k + 300k = 1.1 美元
  const c = calcCost({ inputTokens: 1_000_000, cachedInputTokens: 600_000, outputTokens: 0 }, p);
  approxCost(c, 1.1);
});

await check('cachedInputTokens 越界被裁剪，cachedInput 缺省继承 input 价', () => {
  const c = calcCost({ inputTokens: 1000, cachedInputTokens: 5000, outputTokens: 0 }, { input: 2, output: 8 });
  approxCost(c, 1000 * 2 / 1e6);
});

await check('空 usage 与零价格', () => {
  approxCost(calcCost({}, p), 0);
  approxCost(calcCost({ inputTokens: 123, outputTokens: 45 }, { input: 0, output: 0 }), 0);
});

await check('summarizeUsage 汇总多条记录', () => {
  const records = [
    { inputTokens: 1_000_000, cachedInputTokens: 0, outputTokens: 0 },       // 2.0
    { inputTokens: 1_000_000, cachedInputTokens: 1_000_000, outputTokens: 0 }, // 0.5
    { inputTokens: 0, cachedInputTokens: 0, outputTokens: 250_000 },         // 2.0
  ];
  const s = summarizeUsage(records, p);
  assertEqual(s.requests, 3);
  assertEqual(s.inputTokens, 2_000_000);
  assertEqual(s.cachedTokens, 1_000_000);
  assertEqual(s.outputTokens, 250_000);
  approxCost(s.costUsd, 4.5);
  approxCost(s.avgCostUsd, 1.5);
});

await check('summarizeUsage 空数组返回全 0', () => {
  const s = summarizeUsage([], p);
  assertEqual(JSON.stringify(s), JSON.stringify({ requests: 0, inputTokens: 0, outputTokens: 0, cachedTokens: 0, costUsd: 0, avgCostUsd: 0 }));
});
