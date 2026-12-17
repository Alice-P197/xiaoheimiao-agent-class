// @starter
// Pass@k 无偏估计与评测汇总。
// passAtK(n, c, k)：n 次采样中有 c 次通过，估计“至少一次通过”的概率。
// 公式：1 - C(n - c, k) / C(n, k)；当 n - c < k 时结果为 1。
// 参数校验：n、c、k 必须是整数，n >= 1，0 <= c <= n，1 <= k <= n，否则 throw Error('参数不合法')
//
// summarizeEval(results, { k = 1 } = {})
// results: [{ taskId, n, c, latencyMs, costUsd }]
// 返回 { tasks, passRate, passAtK, avgLatencyMs, totalCostUsd }
// - tasks：任务数
// - passRate：c > 0 的任务占比
// - passAtK：各任务 passAtK(n, c, k) 的平均值
// - avgLatencyMs / totalCostUsd：平均值与总和（空数组时全部为 0 / 0 / 0 / 0）
// 结果不做四舍五入。
function passAtK(n, c, k) {
  // TODO
  return 0;
}

function summarizeEval(results, { k = 1 } = {}) {
  // TODO
  return { tasks: 0, passRate: 0, passAtK: 0, avgLatencyMs: 0, totalCostUsd: 0 };
}

// @solution
function passAtK(n, c, k) {
  const isInt = (x) => Number.isInteger(x);
  if (!isInt(n) || !isInt(c) || !isInt(k) || n < 1 || c < 0 || c > n || k < 1 || k > n) {
    throw new Error('参数不合法');
  }
  if (n - c < k) return 1;
  let ratio = 1;
  for (let i = 0; i < k; i++) {
    ratio *= (n - c - i) / (n - i);
  }
  return 1 - ratio;
}

function summarizeEval(results, { k = 1 } = {}) {
  const list = Array.isArray(results) ? results : [];
  if (list.length === 0) return { tasks: 0, passRate: 0, passAtK: 0, avgLatencyMs: 0, totalCostUsd: 0 };
  let solved = 0;
  let sumPass = 0;
  let sumLatency = 0;
  let totalCost = 0;
  for (const r of list) {
    if (r.c > 0) solved += 1;
    sumPass += passAtK(r.n, r.c, k);
    sumLatency += r.latencyMs ?? 0;
    totalCost += r.costUsd ?? 0;
  }
  return {
    tasks: list.length,
    passRate: solved / list.length,
    passAtK: sumPass / list.length,
    avgLatencyMs: sumLatency / list.length,
    totalCostUsd: totalCost,
  };
}

// @tests
function approxEval(a, b, eps = 1e-9) {
  assert(Math.abs(a - b) <= eps, `期望 ${b}，实际 ${a}`);
}

await check('pass@1 等于单次通过率', () => {
  approxEval(passAtK(5, 1, 1), 0.2);
  approxEval(passAtK(5, 3, 1), 0.6);
  approxEval(passAtK(10, 0, 1), 0);
  approxEval(passAtK(10, 10, 1), 1);
});

await check('pass@2 与组合公式一致', () => {
  // n=5, c=2, k=2 → 1 - C(3,2)/C(5,2) = 1 - 3/10 = 0.7
  approxEval(passAtK(5, 2, 2), 0.7);
  // n=4, c=1, k=2 → 1 - C(3,2)/C(4,2) = 1 - 3/6 = 0.5
  approxEval(passAtK(4, 1, 2), 0.5);
});

await check('剩余未通过样本少于 k 时结果必为 1', () => {
  approxEval(passAtK(4, 3, 2), 1);
  approxEval(passAtK(3, 1, 3), 1);
});

await check('非法参数抛出错误', () => {
  const bad = [[0, 0, 1], [3, 4, 1], [3, -1, 1], [3, 1, 0], [3, 1, 4], [3.5, 1, 1]];
  for (const args of bad) {
    let threw = false;
    try {
      passAtK(...args);
    } catch (e) {
      threw = e.message.includes('参数不合法');
    }
    assert(threw, `参数 ${JSON.stringify(args)} 应抛错`);
  }
});

await check('summarizeEval 汇总多个任务', () => {
  const r = summarizeEval(
    [
      { taskId: 't1', n: 5, c: 2, latencyMs: 1000, costUsd: 0.1 },
      { taskId: 't2', n: 5, c: 0, latencyMs: 3000, costUsd: 0.2 },
      { taskId: 't3', n: 4, c: 1, latencyMs: 2000, costUsd: 0.3 },
    ],
    { k: 2 }
  );
  assertEqual(r.tasks, 3);
  approxEval(r.passRate, 2 / 3);
  approxEval(r.passAtK, (0.7 + 0 + 0.5) / 3);
  assertEqual(r.avgLatencyMs, 2000);
  approxEval(r.totalCostUsd, 0.6);
});

await check('summarizeEval 空数组', () => {
  assertEqual(
    JSON.stringify(summarizeEval([])),
    JSON.stringify({ tasks: 0, passRate: 0, passAtK: 0, avgLatencyMs: 0, totalCostUsd: 0 })
  );
});
