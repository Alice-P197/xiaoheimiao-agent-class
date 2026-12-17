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
