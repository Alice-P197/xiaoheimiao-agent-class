await check('模型给出最终回答时停止', async () => {
  const llm = new MockLLM([
    { call: 'lookupOrder', args: { id: 'A-1042' } },
    { say: '订单已签收 3 天，符合 7 天无理由退款条件。' },
  ]);
  const tools = {
    lookupOrder: async ({ id }) => ({ id, status: 'delivered', days: 3 }),
  };
  const run = await runAgent({ llm, tools, task: '订单 A-1042 能退款吗？' });
  assertEqual(run.stopped, 'final');
  assertEqual(run.turns, 2);
  assert(typeof run.answer === 'string' && run.answer.includes('7 天'), '应返回模型的最终回答');
});

await check('工具结果写回消息列表', async () => {
  const llm = new MockLLM([
    { call: 'lookupOrder', args: { id: 'A-1042' } },
    { say: '可以退款。' },
  ]);
  const tools = {
    lookupOrder: async ({ id }) => ({ id, status: 'delivered', days: 3 }),
  };
  const run = await runAgent({ llm, tools, task: '查订单' });
  const toolMsg = run.messages.find((m) => m.role === 'tool');
  assert(toolMsg, '应产生 role 为 tool 的消息');
  assertEqual(toolMsg.name, 'lookupOrder');
  const observation = JSON.parse(toolMsg.content);
  assertEqual(observation.days, 3);
});

await check('未知工具返回错误观察并继续', async () => {
  const llm = new MockLLM([{ call: 'ghostTool', args: {} }, { say: '已降级处理。' }]);
  const run = await runAgent({ llm, tools: {}, task: '测试未知工具' });
  const toolMsg = run.messages.find((m) => m.role === 'tool');
  assert(toolMsg, '未知工具也应写回一条观察消息');
  const observation = JSON.parse(toolMsg.content);
  assertEqual(observation.ok, false);
  assert(observation.error.includes('未知工具'), '错误信息应说明是未知工具');
  assertEqual(run.stopped, 'final');
});

await check('达到最大轮数时停止', async () => {
  const llm = new MockLLM([{ call: 'ping' }, { call: 'ping' }, { call: 'ping' }]);
  const tools = { ping: async () => ({ pong: true }) };
  const run = await runAgent({ llm, tools, task: '循环', maxTurns: 2 });
  assertEqual(run.stopped, 'max_turns');
  assertEqual(run.turns, 2);
});
