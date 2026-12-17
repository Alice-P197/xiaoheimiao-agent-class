// @starter
// 故障排查：下面这段 Agent 循环实现有 6 个缺陷，请找出并修复，使所有检查通过。
// 期望行为：
// - runAgentTask({ llm, tools, task, policy = () => 'allow', maxTurns = 3 })
// - 返回 { status: 'final' | 'max_turns', answer, turns, trace, messages }
// - 每轮 assistant 消息与 trace 记录（turn 从 1 开始）
// - 没有 toolCalls（或为空数组）时立即返回 final，answer = res.content ?? ''
// - 工具调用：
//     先看 policy(call)：若返回 'deny' → 不执行，observation = { ok: false, error: '权限拒绝' }
//     否则：未知工具 → { ok: false, error: '未知工具: ' + name }
//           执行成功（必须 await）→ { ok: true, data }
//           抛错 → { ok: false, error: err.message }
//     写回消息：{ role: 'tool', name: call.name, content: JSON.stringify(observation) }
//     trace 追加：{ turn, type: 'tool', name: call.name, args, ok: observation.ok, observation }
// - 轮数用尽：{ status: 'max_turns', answer: null, turns: maxTurns, trace, messages }
async function runAgentTask({ llm, tools, task, policy = () => 'allow', maxTurns = 3 }) {
  const messages = [{ role: 'user', content: task }];
  const trace = [];

  for (let turn = 0; turn < maxTurns; turn++) {
    const res = await llm.chat({ messages, turn });
    const toolCalls = res.toolCalls || [];
    messages.push({ role: 'assistant', content: res.content ?? '', toolCalls });
    trace.push({ turn, type: 'assistant', content: res.content ?? '', toolCalls });

    if (res.toolCalls) {
      for (const call of toolCalls) {
        const args = call.args ?? {};
        let observation;
        if (tools[call.name]) {
          observation = tools[call.name](args);
        } else {
          observation = { ok: false };
        }
        trace.push({ turn, type: 'tool', name: call.name, args, ok: true, observation });
        messages.push({ role: 'assistant', name: call.name, content: JSON.stringify(observation) });
      }
      continue;
    }

    return { status: 'final', answer: res.content, turns: turn, trace, messages };
  }

  return { status: 'max_turns', answer: null, turns: maxTurns, trace, messages };
}

// @solution
async function runAgentTask({ llm, tools, task, policy = () => 'allow', maxTurns = 3 }) {
  const messages = [{ role: 'user', content: task }];
  const trace = [];

  for (let turn = 1; turn <= maxTurns; turn++) {
    const res = await llm.chat({ messages, turn });
    const toolCalls = res.toolCalls || [];
    messages.push({ role: 'assistant', content: res.content ?? '', toolCalls });
    trace.push({ turn, type: 'assistant', content: res.content ?? '', toolCalls });

    if (toolCalls.length === 0) {
      return { status: 'final', answer: res.content ?? '', turns: turn, trace, messages };
    }

    for (const call of toolCalls) {
      const args = call.args ?? {};
      let observation;
      if (policy(call) === 'deny') {
        observation = { ok: false, error: '权限拒绝' };
      } else if (typeof tools[call.name] !== 'function') {
        observation = { ok: false, error: '未知工具: ' + call.name };
      } else {
        try {
          const data = await tools[call.name](args);
          observation = { ok: true, data };
        } catch (err) {
          observation = { ok: false, error: err && err.message ? err.message : String(err) };
        }
      }
      trace.push({ turn, type: 'tool', name: call.name, args, ok: observation.ok, observation });
      messages.push({ role: 'tool', name: call.name, content: JSON.stringify(observation) });
    }
  }

  return { status: 'max_turns', answer: null, turns: maxTurns, trace, messages };
}

// @tests
await check('直接回答时立即返回 final，轮次从 1 开始', async () => {
  const llm = new MockLLM([{ say: '直接回答' }]);
  const r = await runAgentTask({ llm, tools: {}, task: '你好' });
  assertEqual(r.status, 'final');
  assertEqual(r.answer, '直接回答');
  assertEqual(r.turns, 1);
  assertEqual(r.trace.length, 1);
  assertEqual(r.trace[0].turn, 1);
});

await check('工具执行必须 await，并以 role=tool 写回观察', async () => {
  const llm = new MockLLM([{ call: 'slowAdd', args: { a: 1, b: 2 } }, { say: '结果是 3' }]);
  const tools = {
    slowAdd: async ({ a, b }) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { sum: a + b };
    },
  };
  const r = await runAgentTask({ llm, tools, task: '算 1+2' });
  assertEqual(r.status, 'final');
  assertEqual(r.turns, 2);
  const toolMsg = r.messages.find((m) => m.role === 'tool');
  assert(toolMsg, '应存在 role=tool 的观察消息');
  assertEqual(toolMsg.name, 'slowAdd');
  const obs = JSON.parse(toolMsg.content);
  assertEqual(obs.ok, true);
  assertEqual(obs.data.sum, 3);
});

await check('policy 为 deny 时不执行工具并写回权限拒绝', async () => {
  let executed = 0;
  const llm = new MockLLM([{ call: 'refund', args: { id: 'A-1' } }, { say: '退款被拒绝，已转人工。' }]);
  const tools = {
    refund: async () => {
      executed += 1;
      return { refunded: true };
    },
  };
  const r = await runAgentTask({ llm, tools, task: '直接退款', policy: (call) => (call.name === 'refund' ? 'deny' : 'allow') });
  assertEqual(executed, 0);
  assertEqual(r.status, 'final');
  const toolMsg = r.messages.find((m) => m.role === 'tool');
  assertEqual(JSON.parse(toolMsg.content).error, '权限拒绝');
  const toolTrace = r.trace.find((t) => t.type === 'tool');
  assertEqual(toolTrace.ok, false);
  assertEqual(toolTrace.observation.error, '权限拒绝');
});

await check('未知工具不会让循环崩溃', async () => {
  const llm = new MockLLM([{ call: 'ghostTool', args: {} }, { say: '已降级处理。' }]);
  const r = await runAgentTask({ llm, tools: {}, task: '测试未知工具' });
  assertEqual(r.status, 'final');
  const toolMsg = r.messages.find((m) => m.role === 'tool');
  const obs = JSON.parse(toolMsg.content);
  assertEqual(obs.ok, false);
  assert(obs.error.includes('未知工具'), '错误信息应说明未知工具');
});

await check('工具抛错被隔离为错误观察', async () => {
  const llm = new MockLLM([{ call: 'boom', args: {} }, { say: '查询超时，已转人工。' }]);
  const tools = {
    boom: () => {
      throw new Error('下游超时');
    },
  };
  const r = await runAgentTask({ llm, tools, task: '查询' });
  assertEqual(r.status, 'final');
  const toolMsg = r.messages.find((m) => m.role === 'tool');
  assertEqual(JSON.parse(toolMsg.content).error, '下游超时');
  assertEqual(r.trace.find((t) => t.type === 'tool').ok, false);
});

await check('达到 maxTurns 返回 max_turns，trace 的 turn 为 1..maxTurns', async () => {
  const llm = new MockLLM(({ turn }) => ({ call: 'ping', args: { n: turn } }));
  const tools = { ping: async ({ n }) => ({ n }) };
  const r = await runAgentTask({ llm, tools, task: '多步检查', maxTurns: 3 });
  assertEqual(r.status, 'max_turns');
  assertEqual(r.turns, 3);
  assertEqual(r.answer, null);
  const assistantTurns = r.trace.filter((t) => t.type === 'assistant').map((t) => t.turn).join(',');
  assertEqual(assistantTurns, '1,2,3');
});
