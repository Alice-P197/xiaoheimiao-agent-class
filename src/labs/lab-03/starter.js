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
