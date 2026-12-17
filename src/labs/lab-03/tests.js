function makeRegistry() {
  const calls = { refund: 0, lookup: 0 };
  return {
    calls,
    registry: {
      refund: {
        schema: {
          required: ['orderId', 'amount'],
          properties: {
            orderId: { type: 'string' },
            amount: { type: 'number' },
            reason: { type: 'string' },
          },
        },
        execute: async (args) => {
          calls.refund += 1;
          return { refundId: 'R-1', ...args };
        },
      },
      lookup: {
        schema: { required: ['id'], properties: { id: { type: 'string' }, verbose: { type: 'boolean' } } },
        execute: async (args) => {
          calls.lookup += 1;
          return { id: args.id, status: 'delivered' };
        },
      },
      explode: {
        schema: {},
        execute: async () => {
          throw new Error('下游服务不可用');
        },
      },
    },
  };
}

await check('合法调用返回 ok 与 data', async () => {
  const { registry, calls } = makeRegistry();
  const res = await dispatchTool(
    { name: 'refund', args: { orderId: 'A-1042', amount: 59, reason: '七天无理由' } },
    registry
  );
  assertEqual(res.ok, true);
  assertEqual(res.data.refundId, 'R-1');
  assertEqual(res.data.amount, 59);
  assertEqual(calls.refund, 1);
});

await check('缺少必填参数时不执行工具', async () => {
  const { registry, calls } = makeRegistry();
  const res = await dispatchTool({ name: 'refund', args: { orderId: 'A-1042' } }, registry);
  assertEqual(res.ok, false);
  assert(res.error.includes('参数校验失败'), '错误应以“参数校验失败”开头');
  assert(res.error.includes('amount'), '错误应指出缺少的字段');
  assertEqual(calls.refund, 0);
});

await check('参数类型错误时不执行工具', async () => {
  const { registry, calls } = makeRegistry();
  const res = await dispatchTool({ name: 'refund', args: { orderId: 'A-1042', amount: '59' } }, registry);
  assertEqual(res.ok, false);
  assert(res.error.includes('amount'), '错误应指出出错的字段');
  assert(res.error.includes('number'), '错误应说明期望类型');
  assertEqual(calls.refund, 0);
});

await check('未知工具返回可读错误', async () => {
  const { registry } = makeRegistry();
  const res = await dispatchTool({ name: 'deleteAll', args: {} }, registry);
  assertEqual(res.ok, false);
  assert(res.error.includes('未知工具'), '错误应说明工具不存在');
  assert(res.error.includes('deleteAll'), '错误应包含工具名');
});

await check('工具异常被隔离为错误结果', async () => {
  const { registry } = makeRegistry();
  const res = await dispatchTool({ name: 'explode', args: {} }, registry);
  assertEqual(res.ok, false);
  assertEqual(res.error, '下游服务不可用');
});

await check('可选参数可以缺省', async () => {
  const { registry } = makeRegistry();
  const res = await dispatchTool({ name: 'lookup', args: { id: 'A-1042' } }, registry);
  assertEqual(res.ok, true);
  assertEqual(res.data.status, 'delivered');
});
