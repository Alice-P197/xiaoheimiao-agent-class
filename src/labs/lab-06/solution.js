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
