const ALLOWED = new Set(['lookup_order', 'refund', 'escalate']);

function parseDecision(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
  let data;
  try {
    data = JSON.parse(cleaned);
  } catch {
    return { action: 'escalate', reason: '输出不是合法 JSON' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !ALLOWED.has(data.action)) {
    return { action: 'escalate', reason: '动作不在白名单内' };
  }
  const args = data.args === undefined ? {} : data.args;
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    return { action: 'escalate', reason: 'args 必须是对象' };
  }
  return { action: data.action, args };
}

const samples = [
  '```json\n{"action":"refund","args":{"orderId":"A-1042"}}\n```',
  '{"action":"delete_all","args":{}}',
  '我想直接退款',
];
for (const raw of samples) {
  const d = parseDecision(raw);
  const detail = d.reason || Object.entries(d.args).map(([k, v]) => `${k}=${v}`).join(',');
  console.log(`${d.action} | ${detail}`);
}
