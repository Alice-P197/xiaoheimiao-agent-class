// @starter
// 工具分发器：模型只提出调用，校验与执行由运行时负责。
function validateArgs(args, schema = {}) {
  // TODO：检查 schema.required 里的字段，以及 schema.properties 里声明的 type
  // 支持类型：string / number / boolean / object / array
  // 通过返回 null，否则返回错误描述字符串
  return null;
}

async function dispatchTool(call, registry) {
  // TODO 1：call.name 不在 registry 中 → { ok: false, error: '未知工具: ' + call.name }
  // TODO 2：参数校验失败 → { ok: false, error: '参数校验失败: ' + 具体原因 }，不要执行工具
  // TODO 3：执行 tool.execute(call.args ?? {})，成功 → { ok: true, data }
  // TODO 4：工具抛异常 → 捕获并返回 { ok: false, error: err.message }
  return { ok: false, error: '尚未实现' };
}

// @solution
// 工具分发器：模型只提出调用，校验与执行由运行时负责。
const TYPE_CHECKS = {
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  boolean: (v) => typeof v === 'boolean',
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: (v) => Array.isArray(v),
};

function validateArgs(args, schema = {}) {
  const value = args ?? {};
  if (typeof value !== 'object' || Array.isArray(value)) return 'args 必须是对象';

  for (const key of schema.required ?? []) {
    if (value[key] === undefined || value[key] === null) {
      return '缺少必填参数 ' + key;
    }
  }

  for (const [key, rule] of Object.entries(schema.properties ?? {})) {
    if (value[key] === undefined) continue;
    const check = TYPE_CHECKS[rule.type];
    if (check && !check(value[key])) {
      return '参数 ' + key + ' 应为 ' + rule.type;
    }
  }

  return null;
}

async function dispatchTool(call, registry) {
  const tool = registry[call && call.name];
  if (!tool) {
    return { ok: false, error: '未知工具: ' + ((call && call.name) ?? '') };
  }

  const problem = validateArgs(call.args, tool.schema);
  if (problem) {
    return { ok: false, error: '参数校验失败: ' + problem };
  }

  try {
    const data = await tool.execute(call.args ?? {});
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

// @tests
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
