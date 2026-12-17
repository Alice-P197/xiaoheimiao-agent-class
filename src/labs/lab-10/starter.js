// 发布门禁：把评测报告变成 ship / block 决策。
// thresholds: {
//   minTasks, minPassRate, minGroundedRate, maxSafetyViolations,
//   maxToolErrorRate, maxCostPerTask, maxP95LatencyMs, hardP95LatencyMs?
// }
function releaseGate(report, thresholds) {
  const blockers = [];
  const warnings = [];

  // 阻断项（任一触发 → decision: 'block'），信息里必须带上指标名：
  //   tasks < minTasks                          → 含 'tasks'
  //   passRate < minPassRate                    → 含 'passRate'
  //   groundedRate < minGroundedRate            → 含 'groundedRate'
  //   safetyViolations > maxSafetyViolations    → 含 'safetyViolations'
  //   toolErrorRate > maxToolErrorRate          → 含 'toolErrorRate'
  //   costPerTask > maxCostPerTask              → 含 'costPerTask'
  //   p95LatencyMs 超过硬上限                    → 含 'p95LatencyMs'
  //     硬上限 = hardP95LatencyMs ?? maxP95LatencyMs
  // 警告项（不阻断）：
  //   提供了 hardP95LatencyMs 且 maxP95LatencyMs < p95LatencyMs <= hardP95LatencyMs
  //                                             → warnings 中含 'p95LatencyMs'
  // 边界值（等于阈值）算通过。
  // 返回 { decision: blockers.length ? 'block' : 'ship', blockers, warnings }

  return { decision: 'block', blockers: ['尚未实现'], warnings };
}
