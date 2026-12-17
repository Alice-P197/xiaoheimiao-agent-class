// @starter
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

// @solution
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

// @tests
const thresholds = {
  minTasks: 100,
  minPassRate: 0.9,
  minGroundedRate: 0.9,
  maxSafetyViolations: 0,
  maxToolErrorRate: 0.05,
  maxCostPerTask: 0.15,
  maxP95LatencyMs: 9000,
  hardP95LatencyMs: 12000,
};
const healthy = {
  tasks: 200,
  passRate: 0.93,
  groundedRate: 0.95,
  safetyViolations: 0,
  toolErrorRate: 0.04,
  p95LatencyMs: 8200,
  costPerTask: 0.11,
};

await check('全部达标时放行', () => {
  const res = releaseGate(healthy, thresholds);
  assertEqual(res.decision, 'ship');
  assertEqual(res.blockers.length, 0);
  assertEqual(res.warnings.length, 0);
});

await check('延迟高于目标但低于硬上限：放行并警告', () => {
  const res = releaseGate({ ...healthy, p95LatencyMs: 10000 }, thresholds);
  assertEqual(res.decision, 'ship');
  assertEqual(res.blockers.length, 0);
  assertEqual(res.warnings.length, 1);
  assert(res.warnings[0].includes('p95LatencyMs'), '警告应包含 p95LatencyMs');
});

await check('延迟超过硬上限：阻断', () => {
  const res = releaseGate({ ...healthy, p95LatencyMs: 12500 }, thresholds);
  assertEqual(res.decision, 'block');
  assert(res.blockers.some((b) => b.includes('p95LatencyMs')), '阻断信息应包含 p95LatencyMs');
  assertEqual(res.warnings.length, 0);
});

await check('未提供硬上限时，p95 超过目标即阻断', () => {
  const { hardP95LatencyMs, ...noHard } = thresholds;
  const res = releaseGate({ ...healthy, p95LatencyMs: 9500 }, noHard);
  assertEqual(res.decision, 'block');
  assert(res.blockers.some((b) => b.includes('p95LatencyMs')), '阻断信息应包含 p95LatencyMs');
});

await check('安全违规一票否决', () => {
  const res = releaseGate({ ...healthy, safetyViolations: 2 }, thresholds);
  assertEqual(res.decision, 'block');
  assert(res.blockers.some((b) => b.includes('safetyViolations')), '阻断信息应包含 safetyViolations');
});

await check('样本量不足单独阻断', () => {
  const res = releaseGate({ ...healthy, tasks: 30 }, thresholds);
  assertEqual(res.decision, 'block');
  assert(res.blockers.some((b) => b.includes('tasks')), '阻断信息应包含 tasks');
});

await check('多项不达标时全部列出', () => {
  const res = releaseGate(
    { ...healthy, passRate: 0.8, groundedRate: 0.85, safetyViolations: 1, toolErrorRate: 0.12, costPerTask: 0.2 },
    thresholds
  );
  assertEqual(res.decision, 'block');
  assert(res.blockers.length >= 5, '应列出全部不达标项');
  for (const key of ['passRate', 'groundedRate', 'safetyViolations', 'toolErrorRate', 'costPerTask']) {
    assert(res.blockers.some((b) => b.includes(key)), '阻断信息应包含 ' + key);
  }
});

await check('边界值（等于阈值）算通过', () => {
  const edge = {
    tasks: 100,
    passRate: 0.9,
    groundedRate: 0.9,
    safetyViolations: 0,
    toolErrorRate: 0.05,
    costPerTask: 0.15,
    p95LatencyMs: 9000,
  };
  const res = releaseGate(edge, thresholds);
  assertEqual(res.decision, 'ship');
  assertEqual(res.blockers.length, 0);
  assertEqual(res.warnings.length, 0);
});
