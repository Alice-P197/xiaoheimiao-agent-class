// @starter
// 把模型返回的文本解析成可信的决策对象。
const ALLOWED = new Set(['lookup_order', 'refund', 'escalate']);

function parseDecision(text) {
  // TODO 1：去掉首尾空白，以及可选的 ```json ... ``` 围栏
  // TODO 2：JSON.parse；失败返回 { action: 'escalate', reason: '...' }
  // TODO 3：结果必须是对象，action 必须在 ALLOWED 中
  // TODO 4：args 缺省为 {}；若存在则必须是普通对象（不能是数组或 null）
  // 任何不合法情况都返回 { action: 'escalate', reason: '...' }，不要抛异常
  return { action: 'escalate', reason: '尚未实现' };
}

// @solution
// 把模型返回的文本解析成可信的决策对象。
const ALLOWED = new Set(['lookup_order', 'refund', 'escalate']);

function parseDecision(text) {
  const cleaned = String(text ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  let data;
  try {
    data = JSON.parse(cleaned);
  } catch (err) {
    return { action: 'escalate', reason: '输出不是合法 JSON' };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { action: 'escalate', reason: '输出必须是 JSON 对象' };
  }
  if (!ALLOWED.has(data.action)) {
    return { action: 'escalate', reason: '未知动作: ' + String(data.action) };
  }

  const args = data.args === undefined ? {} : data.args;
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    return { action: 'escalate', reason: 'args 必须是对象' };
  }

  return { action: data.action, args };
}

// @tests
await check('解析纯 JSON 决策', () => {
  const d = parseDecision('{"action":"lookup_order","args":{"id":"A-1042"}}');
  assertEqual(d.action, 'lookup_order');
  assertEqual(d.args.id, 'A-1042');
});

await check('剥离 Markdown 代码围栏', () => {
  const raw = '```json\n{"action":"refund","args":{"orderId":"A-1042","amount":59}}\n```';
  const d = parseDecision(raw);
  assertEqual(d.action, 'refund');
  assertEqual(d.args.amount, 59);
});

await check('非法 JSON 转人工', () => {
  const d = parseDecision('我觉得可以退款，你先处理吧');
  assertEqual(d.action, 'escalate');
  assert(typeof d.reason === 'string' && d.reason.length > 0, '应给出升级原因');
});

await check('拒绝白名单之外的动作', () => {
  const d = parseDecision('{"action":"delete_database","args":{}}');
  assertEqual(d.action, 'escalate');
  assert(typeof d.reason === 'string' && d.reason.length > 0, '应给出升级原因');
});

await check('args 缺失时补为空对象', () => {
  const d = parseDecision('{"action":"escalate"}');
  assertEqual(d.action, 'escalate');
  assertEqual(JSON.stringify(d.args), '{}');
});

await check('拒绝非对象的 args', () => {
  const d = parseDecision('{"action":"refund","args":[1,2]}');
  assertEqual(d.action, 'escalate');
  const d2 = parseDecision('{"action":"refund","args":null}');
  assertEqual(d2.action, 'escalate');
});
