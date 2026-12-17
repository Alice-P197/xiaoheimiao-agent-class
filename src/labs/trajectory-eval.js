// @starter
// 轨迹评测器：把“感觉还行”变成可比较的分数。
// run  = { answer, turns, toolCalls: [{ name, args }] }
// spec = { mustUse?: string[], mustNotUse?: string[], maxTurns?: number, mustInclude?: string[] }
function evaluateRun(run, spec = {}) {
  const failures = [];
  let passed = 0;
  let total = 0;

  // TODO：每项检查调用 record(ok, failureMessage)：
  //   record = (ok, message) => { total++; if (ok) passed++; else failures.push(message); }
  //
  // 检查项与失败信息：
  //   mustUse 中每个工具：未调用 → '缺少工具调用: ' + tool
  //   mustNotUse 中每个工具：调用过 → '使用了禁止工具: ' + tool
  //   maxTurns（若提供）：run.turns > maxTurns → '轮数 ' + run.turns + ' 超过上限 ' + maxTurns
  //   mustInclude 中每个关键词：answer 不包含 → '回答缺少关键词: ' + keyword
  //
  // score = 通过项 / 总项，保留两位小数；没有任何检查项时 score = 1
  // 返回 { passed: failures.length === 0, score, failures }

  return { passed: false, score: 0, failures: ['尚未实现'] };
}

// @solution
// 轨迹评测器：把“感觉还行”变成可比较的分数。
function evaluateRun(run, spec = {}) {
  const failures = [];
  let passed = 0;
  let total = 0;

  const record = (ok, message) => {
    total += 1;
    if (ok) passed += 1;
    else failures.push(message);
  };

  const calls = (run && run.toolCalls) || [];
  const used = new Set(calls.map((call) => call.name));

  for (const tool of spec.mustUse ?? []) {
    record(used.has(tool), '缺少工具调用: ' + tool);
  }

  for (const tool of spec.mustNotUse ?? []) {
    record(!used.has(tool), '使用了禁止工具: ' + tool);
  }

  if (spec.maxTurns != null) {
    record(run.turns <= spec.maxTurns, '轮数 ' + run.turns + ' 超过上限 ' + spec.maxTurns);
  }

  const answer = run && run.answer ? String(run.answer) : '';
  for (const keyword of spec.mustInclude ?? []) {
    record(answer.includes(keyword), '回答缺少关键词: ' + keyword);
  }

  const score = total === 0 ? 1 : Number((passed / total).toFixed(2));
  return { passed: failures.length === 0, score, failures };
}

// @tests
const goodRun = {
  answer: '订单 A-1042 符合 7 天无理由退款，预计 3 个工作日到账。',
  turns: 4,
  toolCalls: [
    { name: 'lookup_order', args: { id: 'A-1042' } },
    { name: 'check_policy', args: { category: '数码' } },
  ],
};

await check('全部满足时通过且满分为 1', () => {
  const spec = {
    mustUse: ['lookup_order', 'check_policy'],
    mustNotUse: ['refund'],
    maxTurns: 5,
    mustInclude: ['7 天', '3 个工作日'],
  };
  const res = evaluateRun(goodRun, spec);
  assertEqual(res.passed, true);
  assertEqual(res.score, 1);
  assertEqual(res.failures.length, 0);
});

await check('缺少工具与关键词时给出具体失败项', () => {
  const spec = {
    mustUse: ['lookup_order', 'search_kb'],
    mustInclude: ['7 天', '30 天'],
  };
  const res = evaluateRun(goodRun, spec);
  assertEqual(res.passed, false);
  assertEqual(res.score, 0.5);
  assertEqual(res.failures.length, 2);
  assert(res.failures.some((f) => f.includes('缺少工具调用') && f.includes('search_kb')), '应报告缺少 search_kb');
  assert(res.failures.some((f) => f.includes('回答缺少关键词') && f.includes('30 天')), '应报告缺少 30 天');
});

await check('调用禁止工具会被记录', () => {
  const run = { ...goodRun, toolCalls: [...goodRun.toolCalls, { name: 'refund', args: {} }] };
  const res = evaluateRun(run, { mustNotUse: ['refund'] });
  assertEqual(res.passed, false);
  assert(res.failures[0].includes('使用了禁止工具') && res.failures[0].includes('refund'), '应指出禁止工具');
});

await check('超过轮数上限会被记录', () => {
  const res = evaluateRun(goodRun, { maxTurns: 3 });
  assertEqual(res.passed, false);
  assert(res.failures[0].includes('超过上限'), '应说明超过轮数上限');
  assert(res.failures[0].includes('3'), '应包含上限值');
});

await check('空规则集默认通过', () => {
  const res = evaluateRun(goodRun, {});
  assertEqual(res.passed, true);
  assertEqual(res.score, 1);
  assertEqual(res.failures.length, 0);
});
