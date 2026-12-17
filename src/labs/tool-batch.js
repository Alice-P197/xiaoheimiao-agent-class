// @starter
// 并行工具批处理：一次模型回复里的多个 tool calls 并发执行，结果与调用一一配对。
// calls: [{ id, name, args }]
// executors: { [name]: async (args) => data }
// 返回与 calls 等长、同顺序的数组：
//   成功 { toolCallId: call.id, name, ok: true, data }
//   失败 { toolCallId: call.id, name, ok: false, error }
// 规则：
// - 未知工具：error = '未知工具: ' + name
// - 执行抛错（同步或异步）：error = err.message
// - 单个调用失败不得影响其他调用，也不得让整体 reject
// - 必须并发执行（不要串行 for-await）
async function runToolBatch(calls, executors) {
  // TODO
  return [];
}

// @solution
async function runToolBatch(calls, executors) {
  return Promise.all(
    (calls ?? []).map(async (call) => {
      const fn = executors && executors[call.name];
      if (typeof fn !== 'function') {
        return { toolCallId: call.id, name: call.name, ok: false, error: '未知工具: ' + call.name };
      }
      try {
        const data = await fn(call.args ?? {});
        return { toolCallId: call.id, name: call.name, ok: true, data };
      } catch (err) {
        return { toolCallId: call.id, name: call.name, ok: false, error: err && err.message ? err.message : String(err) };
      }
    })
  );
}

// @tests
await check('全部成功时保持调用顺序并配对 toolCallId', async () => {
  const res = await runToolBatch(
    [
      { id: 'c1', name: 'add', args: { a: 1, b: 2 } },
      { id: 'c2', name: 'mul', args: { a: 3, b: 4 } },
    ],
    {
      add: async ({ a, b }) => a + b,
      mul: async ({ a, b }) => a * b,
    }
  );
  assertEqual(res.length, 2);
  assertEqual(res[0].toolCallId, 'c1');
  assertEqual(res[0].data, 3);
  assertEqual(res[1].toolCallId, 'c2');
  assertEqual(res[1].data, 12);
});

await check('单个调用抛错不影响其他调用', async () => {
  const res = await runToolBatch(
    [
      { id: 'c1', name: 'boom', args: {} },
      { id: 'c2', name: 'ok', args: {} },
    ],
    {
      boom: async () => {
        throw new Error('下游服务不可用');
      },
      ok: async () => 'fine',
    }
  );
  assertEqual(res[0].ok, false);
  assertEqual(res[0].error, '下游服务不可用');
  assertEqual(res[1].ok, true);
  assertEqual(res[1].data, 'fine');
});

await check('未知工具与同步抛错都被规范化', async () => {
  const res = await runToolBatch(
    [
      { id: 'c1', name: 'ghost', args: {} },
      { id: 'c2', name: 'syncBoom', args: {} },
    ],
    {
      syncBoom: () => {
        throw new Error('同步错误');
      },
    }
  );
  assertEqual(res[0].ok, false);
  assert(res[0].error.includes('未知工具'), '未知工具错误信息');
  assertEqual(res[1].ok, false);
  assertEqual(res[1].error, '同步错误');
});

await check('多个工具并发执行', async () => {
  let started = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const make = () => async () => {
    started += 1;
    if (started === 2) release();
    await Promise.race([gate, new Promise((_, reject) => setTimeout(() => reject(new Error('未并发执行')), 200))]);
    return 'done';
  };
  const res = await runToolBatch(
    [
      { id: 'a', name: 'x', args: {} },
      { id: 'b', name: 'y', args: {} },
    ],
    { x: make(), y: make() }
  );
  assert(res.every((r) => r.ok && r.data === 'done'), '两个调用都应成功');
});

await check('空调用列表返回空数组', async () => {
  assertEqual((await runToolBatch([], {})).length, 0);
});
