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
