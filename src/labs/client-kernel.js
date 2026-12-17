// @starter
// 综合实战：迷你 Agent 客户端内核（循环 + 工具分发 + 权限确认 + 预算 + trace）。
// createClientKernel({ llm, tools, policy = () => 'allow', approve = async () => false, maxTurns = 4 })
// 返回 { run(task) }
// tools: { [name]: async (args) => any }
// policy: (call) => 'allow' | 'ask' | 'deny'
// approve: async (call) => boolean（仅当 policy 返回 'ask' 时调用）
// run(task) 返回 { status: 'final' | 'stuck' | 'max_turns', answer: string | null, turns, trace, messages }
// 规则：
// 1. messages 初始为 [{ role: 'user', content: task }]
// 2. 每轮：res = await llm.chat({ messages, turn })；把 assistant 消息（content、toolCalls）写入 messages 与 trace（{ turn, type: 'assistant', content, toolCalls }）
// 3. 没有 toolCalls（或长度为 0）→ { status: 'final', answer: res.content ?? '', turns: turn, trace, messages }
// 4. 逐个处理 call（args = call.args ?? {}）：
//    - 签名 call.name + ':' + JSON.stringify(args) 重复 → 立即返回 { status: 'stuck', answer: null, turns: turn, trace, messages }
//    - 决策 decision = policy(call)；若为 'ask' 再调用 approve(call)，通过则视为 allow，否则视为 deny
//    - deny → 不执行工具，observation = { ok: false, error: '权限拒绝' }
//    - 未知工具 → { ok: false, error: '未知工具: ' + name }
//    - 执行成功 → { ok: true, data }；抛错 → { ok: false, error: err.message }
//    - trace.push({ turn, type: 'tool', name, args, decision, ok: observation.ok, observation })
//    - messages.push({ role: 'tool', name, content: JSON.stringify(observation) })
// 5. 轮数用尽 → { status: 'max_turns', answer: null, turns: maxTurns, trace, messages }
// 不修改传入的工具/policy 参数。
function createClientKernel({ llm, tools, policy = () => 'allow', approve = async () => false, maxTurns = 4 }) {
  // TODO
  return {
    async run(task) {
      return { status: 'max_turns', answer: null, turns: 0, trace: [], messages: [] };
    },
  };
}

// @solution
function createClientKernel({ llm, tools, policy = () => 'allow', approve = async () => false, maxTurns = 4 }) {
  return {
    async run(task) {
      const messages = [{ role: 'user', content: task }];
      const trace = [];
      const seen = new Set();

      for (let turn = 1; turn <= maxTurns; turn++) {
        const res = await llm.chat({ messages, turn });
        const toolCalls = res.toolCalls ?? [];
        messages.push({ role: 'assistant', content: res.content ?? '', toolCalls });
        trace.push({ turn, type: 'assistant', content: res.content ?? '', toolCalls });

        if (toolCalls.length === 0) {
          return { status: 'final', answer: res.content ?? '', turns: turn, trace, messages };
        }

        for (const call of toolCalls) {
          const args = call.args ?? {};
          const signature = call.name + ':' + JSON.stringify(args);
          if (seen.has(signature)) {
            return { status: 'stuck', answer: null, turns: turn, trace, messages };
          }
          seen.add(signature);

          let decision = policy(call);
          if (decision === 'ask') {
            const ok = await approve(call);
            decision = ok ? 'allow' : 'deny';
          }
          let observation;
          if (decision === 'deny') {
            observation = { ok: false, error: '权限拒绝' };
          } else if (typeof tools[call.name] !== 'function') {
            observation = { ok: false, error: '未知工具: ' + call.name };
          } else {
            try {
              observation = { ok: true, data: await tools[call.name](args) };
            } catch (err) {
              observation = { ok: false, error: err && err.message ? err.message : String(err) };
            }
          }
          trace.push({ turn, type: 'tool', name: call.name, args, decision, ok: observation.ok, observation });
          messages.push({ role: 'tool', name: call.name, content: JSON.stringify(observation) });
        }
      }
      return { status: 'max_turns', answer: null, turns: maxTurns, trace, messages };
    },
  };
}

// @tests
await check('完整流程：查询 → 核对 → 最终回答，并记录 trace', async () => {
  const llm = new MockLLM([
    { call: 'lookupOrder', args: { id: 'A-1042' } },
    { call: 'checkPolicy', args: { days: 3 } },
    { say: '订单 A-1042 符合 7 天无理由退款。' },
  ]);
  let executed = 0;
  const tools = {
    lookupOrder: async ({ id }) => {
      executed += 1;
      return { id, status: 'delivered', days: 3 };
    },
    checkPolicy: async ({ days }) => ({ eligible: days <= 7 }),
  };
  const kernel = createClientKernel({ llm, tools, maxTurns: 5 });
  const r = await kernel.run('A-1042 能退款吗');
  assertEqual(r.status, 'final');
  assertEqual(r.turns, 3);
  assert(r.answer.includes('7 天'), '应返回最终答案');
  assertEqual(executed, 1);
  assertEqual(r.trace.filter((t) => t.type === 'tool').length, 2);
  assertEqual(r.trace[1].decision, 'allow');
  const lastToolMsg = r.messages.filter((m) => m.role === 'tool').pop();
  assertEqual(JSON.parse(lastToolMsg.content).data.eligible, true);
});

await check('deny 不执行工具并写回权限拒绝观察', async () => {
  let executed = 0;
  const llm = new MockLLM([{ call: 'refund', args: { id: 'A-1' } }, { say: '退款请求被拒绝，已转人工。' }]);
  const kernel = createClientKernel({
    llm,
    tools: { refund: async () => { executed += 1; return { refunded: true }; } },
    policy: () => 'deny',
  });
  const r = await kernel.run('直接退款');
  assertEqual(executed, 0);
  assertEqual(r.status, 'final');
  const toolMsg = r.messages.find((m) => m.role === 'tool');
  assertEqual(JSON.parse(toolMsg.content).error, '权限拒绝');
  const toolTrace = r.trace.find((t) => t.type === 'tool');
  assertEqual(toolTrace.decision, 'deny');
  assertEqual(toolTrace.ok, false);
});

await check('ask 根据 approve 结果决定执行或拒绝', async () => {
  const mk = (approved) => {
    let executed = 0;
    const llm = new MockLLM([{ call: 'write_file', args: { path: 'src/a.js' } }, { say: '完成' }]);
    const kernel = createClientKernel({
      llm,
      tools: { write_file: async () => { executed += 1; return 'written'; } },
      policy: () => 'ask',
      approve: async () => approved,
    });
    return { kernel, getExecuted: () => executed, calls: [] };
  };
  const ok = mk(true);
  const r1 = await ok.kernel.run('改文件');
  assertEqual(ok.getExecuted(), 1);
  assertEqual(r1.trace.find((t) => t.type === 'tool').decision, 'allow');
  const no = mk(false);
  const r2 = await no.kernel.run('改文件');
  assertEqual(no.getExecuted(), 0);
  assertEqual(r2.trace.find((t) => t.type === 'tool').decision, 'deny');
  assertEqual(JSON.parse(r2.messages.find((m) => m.role === 'tool').content).error, '权限拒绝');
});

await check('重复调用被识别为 stuck 且不重复执行', async () => {
  let calls = 0;
  const llm = new MockLLM(() => ({ call: 'ping', args: { host: 'db' } }));
  const kernel = createClientKernel({ llm, tools: { ping: async () => { calls += 1; return 'pong'; } } });
  const r = await kernel.run('检查');
  assertEqual(r.status, 'stuck');
  assertEqual(calls, 1);
  assertEqual(r.turns, 2);
});

await check('未知工具与工具异常不中断循环', async () => {
  const llm = new MockLLM([{ call: 'ghost', args: {} }, { call: 'boom', args: {} }, { say: '已降级处理。' }]);
  const kernel = createClientKernel({
    llm,
    tools: { boom: async () => { throw new Error('下游超时'); } },
    maxTurns: 4,
  });
  const r = await kernel.run('测试');
  assertEqual(r.status, 'final');
  const obs = r.messages.filter((m) => m.role === 'tool').map((m) => JSON.parse(m.content));
  assert(obs[0].error.includes('未知工具'), '未知工具应返回错误观察');
  assertEqual(obs[1].error, '下游超时');
});

await check('达到 maxTurns 返回 max_turns', async () => {
  const llm = new MockLLM(({ turn }) => ({ call: 'ping', args: { n: turn } }));
  const kernel = createClientKernel({ llm, tools: { ping: async () => 'ok' }, maxTurns: 2 });
  const r = await kernel.run('循环');
  assertEqual(r.status, 'max_turns');
  assertEqual(r.turns, 2);
  assertEqual(r.answer, null);
});
