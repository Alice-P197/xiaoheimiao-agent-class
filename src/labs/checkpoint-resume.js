// @starter
// 可恢复状态图：每个节点成功后保存检查点，节点失败后从检查点续跑，不重复执行已完成节点。
// runResumable(graph, { checkpoint = null, onCheckpoint, maxSteps = 20 } = {})
// graph: { start, nodes: { name: async (state) => partial }, edges: { name: string | (state) => string } }
// checkpoint: { next: string, state: object, path: string[] } 或 null
// 返回 { status: 'done' | 'failed' | 'max_steps', state, path, checkpoint, error? }
// 规则：
// 1. 无 checkpoint 时从 { next: graph.start, state: {}, path: [] } 开始；有则从 checkpoint.next 与克隆的 state/path 继续
// 2. 执行 current = next 对应节点：
//    - 若节点抛出异常 → 返回 { status: 'failed', state, path, checkpoint: { next: current, state, path }, error }
//      （不更新 state/path，所以下次会从失败节点重试）
//    - 成功后合并 state、path.push(current)，计算 next
//    - next === 'END' → 返回 status 'done'，checkpoint.next = 'END'
//    - 若本次运行已执行 maxSteps 个节点且未结束 → status 'max_steps'，checkpoint.next = next
//    - 否则调用 onCheckpoint?.({ next, state, path })、更新本地 checkpoint，继续
// 3. 不修改传入的 checkpoint 对象；config 错误（未知节点/缺少出边）直接 throw Error
async function runResumable(graph, { checkpoint = null, onCheckpoint, maxSteps = 20 } = {}) {
  // TODO
  return { status: 'failed', state: {}, path: [], checkpoint, error: new Error('尚未实现') };
}

// @solution
async function runResumable(graph, { checkpoint = null, onCheckpoint, maxSteps = 20 } = {}) {
  let cp = checkpoint
    ? { next: checkpoint.next, state: { ...checkpoint.state }, path: [...checkpoint.path] }
    : { next: graph.start, state: {}, path: [] };
  let { state, path } = cp;
  let current = cp.next;
  let ran = 0;

  while (current !== 'END') {
    const node = graph.nodes && graph.nodes[current];
    if (typeof node !== 'function') throw new Error('未知节点: ' + current);
    let partial;
    try {
      partial = (await node(state)) || {};
    } catch (err) {
      return {
        status: 'failed',
        state,
        path,
        checkpoint: { next: current, state: { ...state }, path: [...path] },
        error: err,
      };
    }
    state = { ...state, ...partial };
    path.push(current);
    ran += 1;

    let next = graph.edges && graph.edges[current];
    if (typeof next === 'function') next = await next(state);
    if (next == null || next === '') throw new Error('节点缺少出边: ' + current);

    cp = { next, state: { ...state }, path: [...path] };
    if (next === 'END') return { status: 'done', state, path, checkpoint: cp };
    if (ran >= maxSteps) return { status: 'max_steps', state, path, checkpoint: cp };
    onCheckpoint?.({ next, state: { ...state }, path: [...path] });
    current = next;
  }
  return { status: 'done', state, path, checkpoint: cp };
}

// @tests
function makeGraph(counts, flaky = false) {
  return {
    start: 'fetch',
    nodes: {
      fetch: async (s) => {
        counts.fetch = (counts.fetch ?? 0) + 1;
        return { docs: ['d1', 'd2'] };
      },
      write: async (s) => {
        counts.write = (counts.write ?? 0) + 1;
        if (flaky && !s.fixed) throw new Error('写入暂时失败');
        return { draft: s.docs.length + ' 条证据' };
      },
      publish: async (s) => {
        counts.publish = (counts.publish ?? 0) + 1;
        return { url: 'https://example.com/' + s.draft };
      },
    },
    edges: { fetch: 'write', write: 'publish', publish: 'END' },
  };
}

await check('正常执行并在每个节点后回调检查点', async () => {
  const counts = {};
  const snaps = [];
  const r = await runResumable(makeGraph(counts), { onCheckpoint: (cp) => snaps.push(cp.next) });
  assertEqual(r.status, 'done');
  assertEqual(r.path.join('>'), 'fetch>write>publish');
  assertEqual(r.state.url, 'https://example.com/2 条证据');
  assertEqual(r.checkpoint.next, 'END');
  assertEqual(snaps.join(','), 'write,publish');
});

await check('节点失败后从检查点续跑，不重复已完成节点', async () => {
  const counts = {};
  const first = await runResumable(makeGraph(counts, true));
  assertEqual(first.status, 'failed');
  assert(first.error.message.includes('写入暂时失败'), '应返回原始错误');
  assertEqual(first.checkpoint.next, 'write');
  assertEqual(first.path.join('>'), 'fetch');
  assertEqual(counts.fetch, 1);

  const graph = makeGraph(counts, true);
  const fixedWrite = graph.nodes.write;
  graph.nodes.write = async (s) => fixedWrite({ ...s, fixed: true });
  const second = await runResumable(graph, { checkpoint: first.checkpoint });
  assertEqual(second.status, 'done');
  assertEqual(second.path.join('>'), 'fetch>write>publish');
  assertEqual(counts.fetch, 1, '续跑不应再次执行 fetch');
  assertEqual(counts.write, 2, 'write 失败一次、成功一次');
  assertEqual(counts.publish, 1);
});

await check('maxSteps 截断后可从检查点继续', async () => {
  const counts = {};
  const part = await runResumable(makeGraph(counts), { maxSteps: 2 });
  assertEqual(part.status, 'max_steps');
  assertEqual(part.checkpoint.next, 'publish');
  assertEqual(part.path.join('>'), 'fetch>write');
  const rest = await runResumable(makeGraph(counts), { checkpoint: part.checkpoint });
  assertEqual(rest.status, 'done');
  assertEqual(rest.path.join('>'), 'fetch>write>publish');
  assertEqual(counts.fetch, 1);
  assertEqual(counts.write, 1);
  assertEqual(counts.publish, 1);
});

await check('不修改传入的 checkpoint 对象', async () => {
  const cp = { next: 'write', state: { docs: ['x'] }, path: ['fetch'] };
  const snapshot = JSON.stringify(cp);
  const r = await runResumable(makeGraph({}), { checkpoint: cp });
  assertEqual(r.status, 'done');
  assertEqual(JSON.stringify(cp), snapshot);
});

await check('配置错误（缺少出边）抛出异常', async () => {
  let err = null;
  try {
    await runResumable({ start: 'a', nodes: { a: () => ({}) }, edges: {} });
  } catch (e) {
    err = e;
  }
  assert(err && err.message.includes('缺少出边'), '缺少出边应抛错');
});
