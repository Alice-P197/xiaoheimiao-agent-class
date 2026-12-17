// @starter
// 交接路由执行器：按智能体返回的 handoffTo 转移任务，检测乒乓循环与跳数上限。
// runHandoff(task, start, agents, { maxHops = 4 } = {})
// agents: { [name]: async ({ task, hop }) => { handoffTo?: string | null, answer?: string } }
// 返回 { status, path, answer }
// 规则：
// 1. current = start，path = []；循环执行：
//    - agents[current] 不存在 → { status: 'unknown_agent', path, answer: null }
//    - path.push(current)，hop = path.length
//    - 调用 agents[current]({ task, hop })；若 handoffTo 为 null/undefined → { status: 'done', path, answer: res.answer ?? '' }
//    - 若 handoffTo 已在 path 中（包括交回自己）→ { status: 'loop', path, answer: null }
//    - 若 path.length >= maxHops → { status: 'max_hops', path, answer: null }
//    - 否则 current = handoffTo 继续
function runHandoff(task, start, agents, { maxHops = 4 } = {}) {
  // TODO
  return { status: 'unknown_agent', path: [], answer: null };
}

// @solution
async function runHandoff(task, start, agents, { maxHops = 4 } = {}) {
  let current = start;
  const path = [];
  while (true) {
    if (!agents || typeof agents[current] !== 'function') {
      return { status: 'unknown_agent', path, answer: null };
    }
    path.push(current);
    const res = (await agents[current]({ task, hop: path.length })) || {};
    if (res.handoffTo == null) {
      return { status: 'done', path, answer: res.answer ?? '' };
    }
    if (path.includes(res.handoffTo)) {
      return { status: 'loop', path, answer: null };
    }
    if (path.length >= maxHops) {
      return { status: 'max_hops', path, answer: null };
    }
    current = res.handoffTo;
  }
}

// @tests
await check('一次交接后由专家完成', async () => {
  const agents = {
    triage: async ({ task }) => ({ handoffTo: 'refund', note: task }),
    refund: async () => ({ answer: '符合退款条件' }),
  };
  const r = await runHandoff('订单 A-1 能退款吗', 'triage', agents);
  assertEqual(r.status, 'done');
  assertEqual(r.path.join('>'), 'triage>refund');
  assertEqual(r.answer, '符合退款条件');
});

await check('起始智能体直接完成', async () => {
  const agents = { triage: async () => ({ answer: '直接回答' }) };
  const r = await runHandoff('你好', 'triage', agents);
  assertEqual(r.status, 'done');
  assertEqual(r.path.join('>'), 'triage');
  assertEqual(r.answer, '直接回答');
});

await check('交回自己或形成 A→B→A 时识别为 loop', async () => {
  const self = await runHandoff('x', 'a', { a: async () => ({ handoffTo: 'a' }) });
  assertEqual(self.status, 'loop');
  assertEqual(self.path.join('>'), 'a');

  const pingpong = await runHandoff('x', 'a', {
    a: async () => ({ handoffTo: 'b' }),
    b: async () => ({ handoffTo: 'a' }),
  });
  assertEqual(pingpong.status, 'loop');
  assertEqual(pingpong.path.join('>'), 'a>b');
  assertEqual(pingpong.answer, null);
});

await check('超过 maxHops 时停止', async () => {
  const agents = {
    a: async () => ({ handoffTo: 'b' }),
    b: async () => ({ handoffTo: 'c' }),
    c: async () => ({ handoffTo: 'd' }),
    d: async () => ({ answer: 'done' }),
  };
  const r = await runHandoff('x', 'a', agents, { maxHops: 3 });
  assertEqual(r.status, 'max_hops');
  assertEqual(r.path.join('>'), 'a>b>c');
  const ok = await runHandoff('x', 'a', agents, { maxHops: 4 });
  assertEqual(ok.status, 'done');
  assertEqual(ok.path.join('>'), 'a>b>c>d');
});

await check('目标或起点不存在时返回 unknown_agent', async () => {
  const r1 = await runHandoff('x', 'ghost', {});
  assertEqual(r1.status, 'unknown_agent');
  assertEqual(r1.path.length, 0);
  const r2 = await runHandoff('x', 'a', { a: async () => ({ handoffTo: 'ghost' }) });
  assertEqual(r2.status, 'unknown_agent');
  assertEqual(r2.path.join('>'), 'a');
});

await check('传递 hop 计数给每个处理者', async () => {
  const hops = [];
  const agents = {
    a: async ({ hop }) => {
      hops.push(hop);
      return { handoffTo: 'b' };
    },
    b: async ({ hop }) => {
      hops.push(hop);
      return { answer: 'ok' };
    },
  };
  await runHandoff('x', 'a', agents);
  assertEqual(hops.join(','), '1,2');
});
