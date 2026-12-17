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
