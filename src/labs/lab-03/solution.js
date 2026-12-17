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
