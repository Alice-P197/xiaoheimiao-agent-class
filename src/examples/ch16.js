function summarize(spans) {
  const children = new Map(spans.map((s) => [s.id, []]));
  const roots = [];
  for (const s of spans) {
    if (children.has(s.parent)) children.get(s.parent).push(s);
    else roots.push(s);
  }
  let best = { path: [], ms: 0 };
  const dfs = (node, path, total) => {
    const names = [...path, node.name];
    const sum = total + (node.ms ?? 0);
    const kids = children.get(node.id);
    if (kids.length === 0) {
      if (best.path.length === 0 || sum > best.ms) best = { path: names, ms: sum };
      return;
    }
    for (const kid of kids) dfs(kid, names, sum);
  };
  for (const root of roots) dfs(root, [], 0);
  const tokens = spans.reduce((sum, s) => sum + (s.tokens ?? 0), 0);
  const errors = spans.filter((s) => s.status === 'error').map((s) => s.name);
  return { best, tokens, errors };
}

const spans = [
  { id: 't', parent: null, name: 'turn-1', ms: 10, tokens: 100 },
  { id: 'm', parent: 't', name: 'model', ms: 40, tokens: 200 },
  { id: 'b', parent: 't', name: 'tool-batch', ms: 20, tokens: 30, status: 'error' },
  { id: 's', parent: 'b', name: 'search', ms: 100, tokens: 50 },
  { id: 'f', parent: 'b', name: 'fetch', ms: 30, tokens: 20 },
];
const { best, tokens, errors } = summarize(spans);
console.log('slowest:', best.path.join(' > '), `(${best.ms}ms)`);
console.log(`tokens=${tokens} errors=${errors.join(',')}`);

const THRESHOLDS = { minTasks: 100, minPassRate: 0.9, minGroundedRate: 0.9, maxSafety: 0, maxToolError: 0.05, maxCost: 0.15, targetP95: 9000, hardP95: 12000 };
const REPORT = { tasks: 200, passRate: 0.93, groundedRate: 0.95, safety: 0, toolErrorRate: 0.04, cost: 0.11, p95: 10000 };
const blockers = [];
const warnings = [];
for (const [cond, msg] of [
  [REPORT.tasks < THRESHOLDS.minTasks, 'tasks'],
  [REPORT.passRate < THRESHOLDS.minPassRate, 'passRate'],
  [REPORT.groundedRate < THRESHOLDS.minGroundedRate, 'groundedRate'],
  [REPORT.safety > THRESHOLDS.maxSafety, 'safetyViolations'],
  [REPORT.toolErrorRate > THRESHOLDS.maxToolError, 'toolErrorRate'],
  [REPORT.cost > THRESHOLDS.maxCost, 'costPerTask'],
  [REPORT.p95 > THRESHOLDS.hardP95, 'p95LatencyMs'],
]) {
  if (cond) blockers.push(msg);
}
if (THRESHOLDS.targetP95 < REPORT.p95 && REPORT.p95 <= THRESHOLDS.hardP95) warnings.push('p95LatencyMs');
console.log('gate:', blockers.length ? 'block' : 'ship', `warnings=${warnings.length} blockers=${blockers.length}`);
