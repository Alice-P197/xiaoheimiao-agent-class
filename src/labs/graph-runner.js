// @starter
// 迷你状态图执行器：节点函数、条件边、最大步数与状态合并。
// runGraph(graph, input, { maxSteps = 20 } = {})
// graph: {
//   start: 'plan',
//   nodes: { plan: async (state) => partialState, ... },
//   edges: { plan: 'research' | (state) => 'research', ... }  // 终点用 'END' 表示
// }
// 返回 { status: 'done' | 'max_steps', state, path, steps }
// 规则：
// 1. state 初始为 { ...input }，current = graph.start，path = []
// 2. 节点函数接收当前 state，返回的普通对象浅合并进 state（返回 undefined 视为 {}）
// 3. edges[current] 可以是字符串或函数（接收合并后的 state）；缺失或返回空 → throw Error('节点缺少出边: ' + current)
// 4. 节点不存在 → throw Error('未知节点: ' + current)
// 5. 每执行一个节点 steps + 1、path.push(current)
// 6. 若下一个节点是 'END' → { status: 'done', ... }
//    若刚执行完第 maxSteps 个节点且还没到 END → { status: 'max_steps', ... }
function runGraph(graph, input, { maxSteps = 20 } = {}) {
  // TODO
  return { status: 'max_steps', state: {}, path: [], steps: 0 };
}

// @solution
async function runGraph(graph, input, { maxSteps = 20 } = {}) {
  let state = { ...(input ?? {}) };
  let current = graph.start;
  const path = [];
  let steps = 0;

  while (current !== 'END') {
    const node = graph.nodes && graph.nodes[current];
    if (typeof node !== 'function') throw new Error('未知节点: ' + current);
    const partial = (await node(state)) || {};
    state = { ...state, ...partial };
    steps += 1;
    path.push(current);

    let next = graph.edges && graph.edges[current];
    if (typeof next === 'function') next = await next(state);
    if (next == null || next === '') throw new Error('节点缺少出边: ' + current);

    if (next === 'END') return { status: 'done', state, path, steps };
    if (steps >= maxSteps) return { status: 'max_steps', state, path, steps };
    current = next;
  }
  return { status: 'done', state, path, steps };
}

// @tests
await check('线性图按顺序执行并合并状态', async () => {
  const graph = {
    start: 'a',
    nodes: {
      a: async (s) => ({ a: s.input + 1 }),
      b: async (s) => ({ b: s.a * 2 }),
    },
    edges: { a: 'b', b: 'END' },
  };
  const r = await runGraph(graph, { input: 3 });
  assertEqual(r.status, 'done');
  assertEqual(r.path.join('>'), 'a>b');
  assertEqual(r.steps, 2);
  assertEqual(r.state.a, 4);
  assertEqual(r.state.b, 8);
});

await check('条件边根据状态选择分支', async () => {
  const graph = {
    start: 'route',
    nodes: {
      route: () => ({}),
      simple: () => ({ answer: 'easy' }),
      hard: () => ({ answer: 'complex' }),
    },
    edges: {
      route: (s) => (s.level === 'high' ? 'hard' : 'simple'),
      simple: 'END',
      hard: 'END',
    },
  };
  const easy = await runGraph(graph, { level: 'low' });
  assertEqual(easy.path.join('>'), 'route>simple');
  assertEqual(easy.state.answer, 'easy');
  const hard = await runGraph(graph, { level: 'high' });
  assertEqual(hard.path.join('>'), 'route>hard');
  assertEqual(hard.state.answer, 'complex');
});

await check('循环图达到 maxSteps 时停止', async () => {
  const graph = {
    start: 'draft',
    nodes: {
      draft: (s) => ({ revisions: (s.revisions ?? 0) + 1 }),
      review: (s) => ({ score: s.revisions * 2 }),
    },
    edges: {
      draft: 'review',
      review: (s) => (s.score >= 10 ? 'END' : 'draft'),
    },
  };
  const r = await runGraph(graph, {}, { maxSteps: 4 });
  assertEqual(r.status, 'max_steps');
  assertEqual(r.steps, 4);
  assertEqual(r.path.join('>'), 'draft>review>draft>review');
  assertEqual(r.state.revisions, 2);
  const done = await runGraph(graph, {}, { maxSteps: 10 });
  assertEqual(done.status, 'done');
  assertEqual(done.state.score, 10);
});

await check('未知节点与缺少出边抛出错误', async () => {
  let e1 = null;
  try {
    await runGraph({ start: 'ghost', nodes: {}, edges: {} }, {});
  } catch (e) {
    e1 = e;
  }
  assert(e1 && e1.message.includes('未知节点'), '未知节点应抛错');
  let e2 = null;
  try {
    await runGraph({ start: 'a', nodes: { a: () => ({}) }, edges: {} }, {});
  } catch (e) {
    e2 = e;
  }
  assert(e2 && e2.message.includes('缺少出边'), '缺少出边应抛错');
});

await check('节点返回 undefined 时保持状态不变', async () => {
  const r = await runGraph(
    { start: 'a', nodes: { a: () => undefined }, edges: { a: 'END' } },
    { x: 1 }
  );
  assertEqual(r.status, 'done');
  assertEqual(r.state.x, 1);
  assertEqual(r.steps, 1);
});
