/* 小黑喵 Agent 工作台 · 毕业内核（JavaScript 代码栈）
 *
 * 与 capstone.py 结构一一对应：
 *   1. 工具注册表：lookup_order / check_policy / search_kb / calculator / create_refund
 *   2. 权限策略：只读工具自动允许（allow），写入工具必须确认（ask）
 *   3. 主循环：模型决策 → 工具调用 → 观察写回 → 下一轮或最终回答
 *   4. 离线自测：不填 Key 时用脚本模型跑通完整退款流程
 *   5. BYOK 直连：读取 __XHM_CTX__（页面注入的 baseUrl / model / apiKey / task / autoApprove），
 *      在浏览器里直接用 fetch 请求你的模型接口
 *
 * 在网页「项目工坊 → 毕业内核」里可以直接编辑并运行；离线自测与 capstone.py 输出一致。
 */
const CTX = globalThis.__XHM_CTX__ || null;
const DEMO_TASK = '订单 A-1042 能退款吗？';

const ORDERS = {
  'A-1042': { orderId: 'A-1042', status: 'delivered', days: 3, amount: 59, category: '数码' },
  'B-2088': { orderId: 'B-2088', status: 'delivered', days: 12, amount: 299, category: '家电' },
};
const REFUNDS = {};
const KB = [
  { id: 'refund-time', source: '《退款规则》v3.2 §2.1', keywords: ['到账', '多久', '退款', '退回'], text: '退款到账时间：审核通过后 7 个工作日内原路退回。' },
  { id: 'invoice', source: '《发票制度》v1.8 §3', keywords: ['发票', '开票'], text: '发票将在订单完成后 3 个工作日内开具并发送到预留邮箱。' },
  { id: 'refund-rule', source: '《退货规则》v2.4 §1.2', keywords: ['退货', '七天', '7天', '无理由', '条件'], text: '签收后 7 天内可申请无理由退货，生鲜类与已激活的虚拟商品除外。' },
];
const POLICY = {
  lookup_order: ['allow', '只读'],
  check_policy: ['allow', '只读'],
  search_kb: ['allow', '只读'],
  calculator: ['allow', '只读'],
  create_refund: ['ask', '生效写入'],
};

const SYSTEM_PROMPT =
  '你是小黑喵工作台的客服 Agent。回答必须基于工具返回的事实，不得编造订单或制度条文。' +
  '办理退款时先调用 lookup_order 查询订单，再调用 check_policy 核对政策，' +
  '确认符合条件后调用 create_refund；写入类工具会触发人工确认，' +
  '如果用户拒绝或工具返回错误，要如实说明未产生任何写入。' +
  '涉及制度问题时使用 search_kb 并给出来源；涉及金额计算时使用 calculator。';

const TOOLS = [
  { type: 'function', function: {
    name: 'lookup_order', description: '按订单号查询订单状态、签收天数、实付金额与商品类目',
    parameters: { type: 'object', properties: { orderId: { type: 'string' } }, required: ['orderId'] } } },
  { type: 'function', function: {
    name: 'check_policy', description: '核对退款政策：给定商品类目与签收天数，返回是否符合 7 天无理由退货',
    parameters: { type: 'object', properties: { category: { type: 'string' }, days: { type: 'number' } }, required: ['category', 'days'] } } },
  { type: 'function', function: {
    name: 'search_kb', description: '检索企业制度知识库（退款到账时间、发票、退货条件），返回条文与出处',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } } },
  { type: 'function', function: {
    name: 'calculator', description: '计算四则运算表达式，例如 (199 + 249) * 1.15',
    parameters: { type: 'object', properties: { expression: { type: 'string' } }, required: ['expression'] } } },
  { type: 'function', function: {
    name: 'create_refund', description: '为符合退货政策的订单创建退款单（生效写入，执行前必须经过用户确认）',
    parameters: { type: 'object', properties: { orderId: { type: 'string' }, amount: { type: 'number' }, reason: { type: 'string' } }, required: ['orderId', 'amount', 'reason'] } } },
];

const j = (value) => JSON.stringify(value);

// ---------- 工具实现 ----------

function calc(text) {
  const s = String(text).replace(/×/g, '*').replace(/÷/g, '/');
  let i = 0;
  const peek = () => {
    while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i += 1;
    return i < s.length ? s[i] : '';
  };
  const factor = () => {
    const ch = peek();
    if (ch && (ch === '+' || ch === '-')) {
      i += 1;
      const v = factor();
      return ch === '-' ? -v : v;
    }
    if (ch === '(') {
      i += 1;
      const v = expr();
      if (peek() !== ')') throw new Error('括号不匹配');
      i += 1;
      return v;
    }
    const start = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i += 1;
    if (start === i) throw new Error('此处应为数字');
    const n = Number(s.slice(start, i));
    if (!Number.isFinite(n)) throw new Error('此处应为数字');
    return n;
  };
  const term = () => {
    let v = factor();
    for (;;) {
      const ch = peek();
      if (ch && (ch === '*' || ch === '/')) {
        i += 1;
        const r = factor();
        if (ch === '*') v *= r;
        else {
          if (r === 0) throw new Error('除数不能为 0');
          v /= r;
        }
      } else return v;
    }
  };
  const expr = () => {
    let v = term();
    for (;;) {
      const ch = peek();
      if (ch && (ch === '+' || ch === '-')) {
        i += 1;
        const r = term();
        v = ch === '+' ? v + r : v - r;
      } else return v;
    }
  };
  if (!s.trim()) throw new Error('表达式为空');
  let value = expr();
  if (peek() !== '') throw new Error('无法解析表达式');
  value = Math.round(value * 1e6) / 1e6;
  return value;
}

function runTool(name, args) {
  const bad = (message) => ({ ok: false, error: '参数不合法：' + message });
  if (name === 'lookup_order') {
    const oid = args.orderId;
    if (typeof oid !== 'string' || !oid.trim()) return bad('orderId 必须是非空字符串');
    const order = ORDERS[oid.trim().toUpperCase()];
    return order ? { ...order } : { ok: false, error: `订单 ${oid} 不存在` };
  }
  if (name === 'check_policy') {
    const category = args.category;
    const days = args.days;
    if (typeof category !== 'string' || !category.trim()) return bad('category 必须是非空字符串');
    if (typeof days !== 'number' || !Number.isFinite(days)) return bad('days 必须是数字');
    return { eligible: days <= 7, rule: '7 天无理由退货', windowDays: 7, category };
  }
  if (name === 'search_kb') {
    const query = args.query;
    if (typeof query !== 'string' || !query.trim()) return bad('query 必须是非空字符串');
    let best = null;
    let hits = 0;
    for (const doc of KB) {
      const count = doc.keywords.filter((kw) => query.includes(kw)).length;
      if (count > hits) {
        best = doc;
        hits = count;
      }
    }
    return best ? { id: best.id, source: best.source, text: best.text } : { hits: 0 };
  }
  if (name === 'calculator') {
    const expression = args.expression;
    if (typeof expression !== 'string' || !expression.trim()) return bad('expression 必须是非空字符串');
    try {
      return { ok: true, value: calc(expression), expression };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  }
  if (name === 'create_refund') {
    const oid = args.orderId;
    const amount = args.amount;
    const reason = args.reason;
    if (typeof oid !== 'string' || !oid.trim()) return bad('orderId 必须是非空字符串');
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return bad('amount 必须是大于 0 的数字');
    if (typeof reason !== 'string' || !reason.trim()) return bad('reason 必须是非空字符串');
    const order = ORDERS[oid.trim().toUpperCase()];
    if (!order) return { ok: false, error: `订单 ${oid} 不存在，无法创建退款单` };
    if (order.days > 7) return { ok: false, error: `订单已签收 ${order.days} 天，超出 7 天无理由退货窗口` };
    const refundId = 'R-' + order.orderId.split('-').pop();
    const record = { refundId, orderId: order.orderId, amount, reason, status: 'created', eta: '3 个工作日内原路退回' };
    REFUNDS[refundId] = record;
    return { ...record };
  }
  return { ok: false, error: '未知工具 ' + name };
}

// ---------- 权限裁决 + 人工确认 ----------

async function handleTool(name, args) {
  if (args === null) {
    console.log(`[permission] deny · ${name} · 参数不是合法 JSON 对象`);
    return { ok: false, error: '工具参数不是合法的 JSON 对象' };
  }
  const spec = POLICY[name];
  if (!spec) {
    console.log(`[permission] deny · ${name} · 未注册工具`);
    return { ok: false, error: '未知工具 ' + name };
  }
  const [policy, risk] = spec;
  if (policy === 'ask') {
    console.log(`[permission] ask · ${name} · ${risk} · 需要确认`);
    const allowed = CTX ? Boolean(CTX.autoApprove ?? true) : true;
    console.log(`[approval] ${name} ${j(args)} → ${allowed ? '已允许' : '已拒绝'}`);
    if (!allowed) {
      console.log(`[permission] deny · 用户拒绝执行 ${name}`);
      return { ok: false, error: '用户拒绝执行，未产生任何写入' };
    }
    console.log(`[permission] allow · 用户已允许 ${name}`);
  } else {
    console.log(`[permission] allow · ${name} · ${risk} · 自动允许`);
  }
  return runTool(name, args);
}

// ---------- 模型调用：脚本模型（离线） / 真实模型（BYOK） ----------

function scriptedModel(turn, messages) {
  const usage = { prompt_tokens: 200, completion_tokens: 56 };
  if (turn === 1) {
    const text = messages[messages.length - 1].content;
    const match = text.match(/[A-Za-z]-\d{3,}/);
    const orderId = match ? match[0].toUpperCase() : 'A-1042';
    return { content: '', tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'lookup_order', arguments: j({ orderId }) } }], usage };
  }
  if (turn === 2) {
    const order = JSON.parse(messages[messages.length - 1].content);
    return { content: '', tool_calls: [{ id: 'call_2', type: 'function', function: { name: 'check_policy', arguments: j({ category: order.category, days: order.days }) } }], usage };
  }
  if (turn === 3) {
    const order = JSON.parse(messages[messages.length - 3].content);
    return { content: '', tool_calls: [{ id: 'call_3', type: 'function', function: { name: 'create_refund', arguments: j({ orderId: order.orderId, amount: order.amount, reason: '七天无理由' }) } }], usage };
  }
  const toolResults = messages.filter((m) => m.role === 'tool').map((m) => m.content);
  let orderId = 'A-1042';
  let amount = 59;
  const match = (toolResults[0] || '').match(/"orderId":"([^"]+)"/);
  if (match) {
    orderId = match[1];
    amount = (ORDERS[orderId] || {}).amount ?? amount;
  }
  let refund = null;
  for (let k = toolResults.length - 1; k >= 0; k -= 1) {
    if (toolResults[k].includes('"refundId"')) {
      refund = JSON.parse(toolResults[k]);
      break;
    }
  }
  let answer;
  if (refund) {
    answer = `已为订单 ${orderId} 创建退款单（单号 ${refund.refundId}，金额 ${amount} 元）。审核通过后预计 3 个工作日内原路退回，请留意短信通知。`;
  } else if (toolResults.some((t) => t.includes('未产生任何写入'))) {
    answer = `已取消退款申请，没有创建任何退款单，订单 ${orderId} 保持「已签收」状态。`;
  } else if (toolResults.some((t) => t.includes('超出'))) {
    answer = `订单 ${orderId} 已超过 7 天无理由退货窗口，无法直接办理退款。`;
  } else {
    answer = `订单 ${orderId} 暂时无法办理退款，请核对订单信息或联系人工客服。`;
  }
  return { content: answer, tool_calls: [], usage };
}

async function callModel(messages, turn) {
  if (!CTX) return scriptedModel(turn, messages);
  const body = { model: CTX.model, messages, tools: TOOLS, tool_choice: 'auto', temperature: 0 };
  let res;
  try {
    res = await fetch(CTX.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + CTX.apiKey },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error('无法连接模型接口：请检查网络、Base URL 与跨域（CORS）设置');
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`模型接口返回 ${res.status}：${text.slice(0, 240)}`);
  const data = JSON.parse(text);
  const message = data.choices[0].message;
  return { content: message.content || '', tool_calls: message.tool_calls || [], usage: data.usage || null };
}

function tokenCount(usage, messages, result) {
  if (usage && (usage.total_tokens || usage.prompt_tokens != null)) {
    return Number(usage.total_tokens || (usage.prompt_tokens || 0) + (usage.completion_tokens || 0));
  }
  const payload = j(messages) + (result.content || '') + j(result.tool_calls || []);
  return Math.max(1, Math.floor(payload.length / 2));
}

// ---------- 主循环 ----------

async function main() {
  const task = (CTX && CTX.task) || DEMO_TASK;
  const mode = CTX ? `BYOK ${CTX.model} · ${CTX.baseUrl}` : '离线自测 · 脚本模型';
  console.log(`[mode] ${mode}`);
  console.log(`[plan] task: ${task}`);
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: task },
  ];
  let totalTokens = 0;
  let turns = 0;
  let final = '';
  for (let turn = 1; turn <= 6; turn += 1) {
    turns = turn;
    const result = await callModel(messages, turn);
    totalTokens += tokenCount(result.usage, messages, result);
    const calls = result.tool_calls || [];
    if (calls.length === 0) {
      final = (result.content || '').trim() || '（模型没有返回内容）';
      console.log(`[turn ${turn}] 模型给出最终回答`);
      break;
    }
    messages.push({ role: 'assistant', content: result.content || '', tool_calls: calls });
    for (let idx = 0; idx < calls.length; idx += 1) {
      const call = calls[idx];
      const name = call.function.name;
      const raw = call.function.arguments || '{}';
      console.log(`[turn ${turn}] 模型决定调用工具: ${name}(${raw})`);
      let args = null;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) args = parsed;
      } catch (err) {
        args = null;
      }
      const observation = await handleTool(name, args);
      console.log(`[tool] ${name} → ${j(observation)}`);
      messages.push({ role: 'tool', tool_call_id: call.id || `call_${idx + 1}`, content: j(observation) });
    }
    if (turn === 6) {
      final = '已达到最大轮次（6 轮），任务还没有完成。';
      console.log('[limit] 达到最大轮次（6 轮）');
    }
  }
  console.log(`[final] ${final}`);
  console.log(`[usage] turns=${turns} tokens=${totalTokens}`);
}

try {
  await main();
} catch (err) {
  console.log(`[error] ${err && err.message ? err.message : String(err)}`);
}
