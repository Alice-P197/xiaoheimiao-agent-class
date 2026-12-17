await check('正常路径：调用工具后给出最终回答', async () => {
  const llm = new MockLLM([
    { call: 'lookupOrder', args: { id: 'A-1042' } },
    { say: '订单已签收 3 天，可以退款。' },
  ]);
  const tools = { lookupOrder: async ({ id }) => ({ id, status: 'delivered' }) };
  const run = await runGuardedAgent({ llm, tools, task: '查订单' });
  assertEqual(run.stopped, 'final');
  assertEqual(run.turns, 2);
  assert(run.answer.includes('可以退款'), '应返回最终回答');
  assertEqual(run.trace.length, 1);
  assertEqual(run.trace[0].ok, true);
  assertEqual(run.trace[0].result.data.status, 'delivered');
});

await check('重复调用被识别为 stuck 且不重复执行', async () => {
  let executed = 0;
  const llm = new MockLLM(() => ({ call: 'ping', args: { host: 'db-1' } }));
  const tools = {
    ping: async () => {
      executed += 1;
      return { alive: true };
    },
  };
  const run = await runGuardedAgent({ llm, tools, task: '检查数据库' });
  assertEqual(run.stopped, 'stuck');
  assertEqual(run.turns, 2);
  assertEqual(executed, 1);
  assertEqual(run.trace.length, 1);
});

await check('工具异常转成错误观察，循环继续', async () => {
  const llm = new MockLLM([{ call: 'boom', args: {} }, { say: '查询服务暂不可用，已为你转人工。' }]);
  const tools = {
    boom: async () => {
      throw new Error('连接超时');
    },
  };
  const run = await runGuardedAgent({ llm, tools, task: '查询' });
  assertEqual(run.stopped, 'final');
  assertEqual(run.trace.length, 1);
  assertEqual(run.trace[0].ok, false);
  assertEqual(run.trace[0].result.error, '连接超时');
  assert(run.answer.includes('转人工'), '应继续到最终回答');
});

await check('未知工具不崩溃，返回错误观察', async () => {
  const llm = new MockLLM([{ call: 'ghost', args: {} }, { say: '已处理。' }]);
  const run = await runGuardedAgent({ llm, tools: {}, task: '测试' });
  assertEqual(run.stopped, 'final');
  assertEqual(run.trace[0].ok, false);
  assert(run.trace[0].result.error.includes('未知工具'), '错误应说明工具不存在');
});

await check('不同参数的调用可以继续，直到 maxTurns', async () => {
  const llm = new MockLLM(({ turn }) => ({ call: 'ping', args: { n: turn } }));
  const tools = { ping: async ({ n }) => ({ n }) };
  const run = await runGuardedAgent({ llm, tools, task: '多步检查', maxTurns: 3 });
  assertEqual(run.stopped, 'max_turns');
  assertEqual(run.turns, 3);
  assertEqual(run.trace.length, 3);
  assertEqual(run.trace[2].args.n, 3);
});
