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
