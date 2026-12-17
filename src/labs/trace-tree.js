// @starter
// 调用树构建与成本聚合：把扁平的 span 列表变成树，并统计 token、成本、错误与最慢路径。
// buildTraceTree(spans) → { roots, totalTokens, totalCost, errors, slowestPath, slowestDurationMs }
// spans: [{ id, parentId = null, name, type?, tokens = 0, cost = 0, durationMs = 0, status = 'ok' }]
// 规则：
// - 树节点为 span 的浅拷贝 + children: []；输入顺序即兄弟顺序
// - parentId 为 null/undefined，或指向不存在的 span → 作为根节点
// - totalTokens / totalCost = 所有 span 对应字段之和
// - errors = 所有 status === 'error' 的 span 的 name 数组（输入顺序）
// - slowestPath：从某个根到叶子的路径中，durationMs 之和最大的一条；返回节点 name 数组
//   （并列时保留先遍历到的那条；空输入返回 []，slowestDurationMs = 0）
// - 不修改入参数组或对象
function buildTraceTree(spans) {
  // TODO
  return { roots: [], totalTokens: 0, totalCost: 0, errors: [], slowestPath: [], slowestDurationMs: 0 };
}

// @solution
function buildTraceTree(spans) {
  const list = Array.isArray(spans) ? spans : [];
  const nodes = new Map();
  for (const s of list) {
    nodes.set(s.id, { ...s, children: [] });
  }
  const roots = [];
  for (const s of list) {
    const node = nodes.get(s.id);
    const parent = s.parentId != null ? nodes.get(s.parentId) : null;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }

  let totalTokens = 0;
  let totalCost = 0;
  const errors = [];
  for (const s of list) {
    totalTokens += s.tokens ?? 0;
    totalCost += s.cost ?? 0;
    if (s.status === 'error') errors.push(s.name);
  }

  let slowestPath = [];
  let slowestDurationMs = 0;
  const walk = (node, pathNames, sum) => {
    const names = [...pathNames, node.name];
    const total = sum + (node.durationMs ?? 0);
    if (node.children.length === 0) {
      if (slowestPath.length === 0 || total > slowestDurationMs) {
        slowestPath = names;
        slowestDurationMs = total;
      }
      return;
    }
    for (const child of node.children) walk(child, names, total);
  };
  for (const root of roots) walk(root, [], 0);

  return { roots, totalTokens, totalCost, errors, slowestPath, slowestDurationMs };
}

// @tests
const spanData = () => [
  { id: 'r1', parentId: null, name: 'turn-1', tokens: 100, cost: 0.01, durationMs: 10 },
  { id: 'a', parentId: 'r1', name: 'model', tokens: 200, cost: 0.02, durationMs: 40 },
  { id: 'b', parentId: 'r1', name: 'tool-batch', tokens: 30, cost: 0.001, durationMs: 20, status: 'error' },
  { id: 'b1', parentId: 'b', name: 'search', tokens: 50, cost: 0.002, durationMs: 100 },
  { id: 'b2', parentId: 'b', name: 'fetch', tokens: 20, cost: 0.001, durationMs: 30 },
  { id: 'r2', parentId: null, name: 'turn-2', tokens: 10, cost: 0.001, durationMs: 50 },
];

await check('构建父子树并保持输入顺序', () => {
  const t = buildTraceTree(spanData());
  assertEqual(t.roots.length, 2);
  assertEqual(t.roots[0].name, 'turn-1');
  assertEqual(t.roots[0].children.map((c) => c.name).join(','), 'model,tool-batch');
  assertEqual(t.roots[0].children[1].children.map((c) => c.name).join(','), 'search,fetch');
  assertEqual(t.roots[1].children.length, 0);
});

await check('聚合 token、成本与错误列表', () => {
  const t = buildTraceTree(spanData());
  assertEqual(t.totalTokens, 410);
  assert(Math.abs(t.totalCost - 0.035) < 1e-9, '成本应为 0.035');
  assertEqual(t.errors.join(','), 'tool-batch');
});

await check('找到总耗时最大的根到叶路径', () => {
  const t = buildTraceTree(spanData());
  // turn-1 → tool-batch → search: 10 + 20 + 100 = 130
  assertEqual(t.slowestPath.join('>'), 'turn-1>tool-batch>search');
  assertEqual(t.slowestDurationMs, 130);
});

await check('乱序输入与孤立父节点仍能构建', () => {
  const t = buildTraceTree([
    { id: 'child', parentId: 'parent', name: 'child', durationMs: 5 },
    { id: 'parent', parentId: null, name: 'parent', durationMs: 10 },
    { id: 'orphan', parentId: 'missing', name: 'orphan', durationMs: 30 },
  ]);
  assertEqual(t.roots.map((r) => r.name).join(','), 'parent,orphan');
  assertEqual(t.roots[0].children[0].name, 'child');
  assertEqual(t.slowestPath.join('>'), 'orphan');
  assertEqual(t.slowestDurationMs, 30);
});

await check('并列最慢路径保留先遍历到的', () => {
  const t = buildTraceTree([
    { id: '1', name: 'first', durationMs: 50 },
    { id: '2', name: 'second', durationMs: 50 },
  ]);
  assertEqual(t.slowestPath.join('>'), 'first');
});

await check('空输入与不修改入参', () => {
  const input = spanData();
  const snapshot = JSON.stringify(input);
  buildTraceTree(input);
  assertEqual(JSON.stringify(input), snapshot);
  const empty = buildTraceTree([]);
  assertEqual(empty.roots.length, 0);
  assertEqual(empty.totalTokens, 0);
  assertEqual(empty.totalTokens, 0);
  assertEqual(empty.slowestPath.length, 0);
  assertEqual(empty.slowestDurationMs, 0);
});
