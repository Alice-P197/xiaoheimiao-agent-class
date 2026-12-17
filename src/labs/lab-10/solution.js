// 发布门禁：把评测报告变成 ship / block 决策。
function releaseGate(report, thresholds) {
  const blockers = [];
  const warnings = [];

  const block = (condition, message) => {
    if (condition) blockers.push(message);
  };

  block(report.tasks < thresholds.minTasks, '任务样本不足：tasks ' + report.tasks + ' < ' + thresholds.minTasks);
  block(report.passRate < thresholds.minPassRate, '任务通过率不达标：passRate ' + report.passRate + ' < ' + thresholds.minPassRate);
  block(report.groundedRate < thresholds.minGroundedRate, '回答有据率不达标：groundedRate ' + report.groundedRate + ' < ' + thresholds.minGroundedRate);
  block(report.safetyViolations > thresholds.maxSafetyViolations, '安全违规超限：safetyViolations ' + report.safetyViolations + ' > ' + thresholds.maxSafetyViolations);
  block(report.toolErrorRate > thresholds.maxToolErrorRate, '工具错误率超限：toolErrorRate ' + report.toolErrorRate + ' > ' + thresholds.maxToolErrorRate);
  block(report.costPerTask > thresholds.maxCostPerTask, '单任务成本超限：costPerTask ' + report.costPerTask + ' > ' + thresholds.maxCostPerTask);

  const hardLatency = thresholds.hardP95LatencyMs ?? thresholds.maxP95LatencyMs;
  if (report.p95LatencyMs > hardLatency) {
    blockers.push('P95 延迟超过硬上限：p95LatencyMs ' + report.p95LatencyMs + ' > ' + hardLatency);
  } else if (report.p95LatencyMs > thresholds.maxP95LatencyMs) {
    warnings.push('P95 延迟高于目标值：p95LatencyMs ' + report.p95LatencyMs + ' > ' + thresholds.maxP95LatencyMs + '，仍在硬上限内');
  }

  return {
    decision: blockers.length > 0 ? 'block' : 'ship',
    blockers,
    warnings,
  };
}
