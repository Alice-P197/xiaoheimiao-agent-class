// @starter
// 计划 DAG 校验与拓扑排序。
// steps: [{ id, dependsOn = [] }]
// 返回 { valid, order: string[], errors: string[] }
// 规则：
// - 重复 id → 错误 '重复的步骤 ID: ' + id
// - 依赖不存在的 id → 错误 '步骤 ' + id + ' 依赖不存在的步骤 ' + dep
// - 存在环 → 错误 '存在循环依赖'
// - valid 为 errors 为空；order 仅在 valid 时给出拓扑序（Kahn 算法：每一步从当前入度为 0 的步骤中选输入顺序最靠前的）
// - 空数组 → { valid: true, order: [], errors: [] }
function validatePlan(steps) {
  // TODO
  return { valid: false, order: [], errors: ['尚未实现'] };
}

// @solution
function validatePlan(steps) {
  const list = Array.isArray(steps) ? steps : [];
  const errors = [];
  const byId = new Map();
  const indexOf = new Map();

  list.forEach((s, i) => {
    if (byId.has(s.id)) {
      if (!errors.includes('重复的步骤 ID: ' + s.id)) errors.push('重复的步骤 ID: ' + s.id);
    } else {
      byId.set(s.id, { ...s, dependsOn: s.dependsOn ?? [] });
      indexOf.set(s.id, i);
    }
  });

  for (const s of byId.values()) {
    for (const dep of s.dependsOn) {
      if (!byId.has(dep)) errors.push(`步骤 ${s.id} 依赖不存在的步骤 ${dep}`);
    }
  }
  if (errors.length > 0) return { valid: false, order: [], errors };

  const indegree = new Map();
  const dependents = new Map();
  for (const id of byId.keys()) {
    indegree.set(id, 0);
    dependents.set(id, []);
  }
  for (const s of byId.values()) {
    for (const dep of s.dependsOn) {
      indegree.set(s.id, indegree.get(s.id) + 1);
      dependents.get(dep).push(s.id);
    }
  }

  const order = [];
  const ready = [...byId.keys()].filter((id) => indegree.get(id) === 0);
  while (ready.length > 0) {
    ready.sort((a, b) => indexOf.get(a) - indexOf.get(b));
    const id = ready.shift();
    order.push(id);
    for (const next of dependents.get(id)) {
      indegree.set(next, indegree.get(next) - 1);
      if (indegree.get(next) === 0) ready.push(next);
    }
  }
  if (order.length !== byId.size) return { valid: false, order: [], errors: ['存在循环依赖'] };
  return { valid: true, order, errors: [] };
}

// @tests
await check('空计划合法', () => {
  assertEqual(JSON.stringify(validatePlan([])), JSON.stringify({ valid: true, order: [], errors: [] }));
});

await check('简单依赖链按拓扑排序', () => {
  const r = validatePlan([
    { id: 'search', dependsOn: [] },
    { id: 'read', dependsOn: ['search'] },
    { id: 'answer', dependsOn: ['read'] },
  ]);
  assertEqual(r.valid, true);
  assertEqual(r.order.join(','), 'search,read,answer');
});

await check('同级就绪时保持输入顺序', () => {
  const r = validatePlan([
    { id: 'plan' },
    { id: 'pricing', dependsOn: ['plan'] },
    { id: 'market', dependsOn: ['plan'] },
    { id: 'tech', dependsOn: ['plan'] },
    { id: 'report', dependsOn: ['pricing', 'market', 'tech'] },
  ]);
  assertEqual(r.valid, true);
  assertEqual(r.order.join(','), 'plan,pricing,market,tech,report');
});

await check('缺少依赖时报告具体错误', () => {
  const r = validatePlan([
    { id: 'a', dependsOn: [] },
    { id: 'b', dependsOn: ['a', 'ghost'] },
  ]);
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('b') && e.includes('ghost')), '错误应指明步骤与缺失依赖');
});

await check('重复 ID 被拒绝', () => {
  const r = validatePlan([{ id: 'a' }, { id: 'a' }]);
  assertEqual(r.valid, false);
  assert(r.errors.some((e) => e.includes('重复') && e.includes('a')), '应报告重复 ID');
});

await check('循环依赖与自依赖被拒绝', () => {
  const cyc = validatePlan([
    { id: 'a', dependsOn: ['c'] },
    { id: 'b', dependsOn: ['a'] },
    { id: 'c', dependsOn: ['b'] },
  ]);
  assertEqual(cyc.valid, false);
  assertEqual(cyc.errors[0], '存在循环依赖');
  const self = validatePlan([{ id: 'a', dependsOn: ['a'] }]);
  assertEqual(self.valid, false);
  assertEqual(self.errors[0], '存在循环依赖');
});
