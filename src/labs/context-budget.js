// @starter
// 上下文预算分配器：保留锚点，再从新到旧装入历史，绝不超预算（除非锚点本身已超）。
function estimateTokens(text) {
  const s = String(text ?? '');
  const cjk = (s.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) ?? []).length;
  const rest = s.replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g, ' ');
  const words = (rest.match(/[A-Za-z0-9]+/g) ?? []).reduce((sum, w) => sum + Math.ceil(w.length / 4), 0);
  const other = (rest.match(/[^\sA-Za-z0-9]/g) ?? []).length;
  return cjk + words + Math.ceil(other / 4);
}

// messages: [{ role, content }]；每条消息固定开销 4 tokens
// 规则：
// 1. 所有 system 消息与最后一条 user 消息是锚点，必须保留
// 2. 其余消息从最新到最旧尝试加入，超出 maxTokens 就跳过（继续试更旧的？不，直接跳过该条并继续尝试更旧的不划算——按顺序遇到第一条放不下就停止装入）
//    —— 为简单起见：从后往前遍历非锚点消息，能装下就保留，装不下就跳过
// 3. 输出保持原始顺序；返回 { messages, usedTokens, dropped, overBudget }
// 4. 锚点总开销超过 maxTokens 时仍然返回锚点，并置 overBudget: true
function fitContext(messages, maxTokens, { keepRecent } = {}) {
  // TODO
  return { messages: [], usedTokens: 0, dropped: 0, overBudget: false };
}

// @solution
function estimateTokens(text) {
  const s = String(text ?? '');
  const cjk = (s.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) ?? []).length;
  const rest = s.replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g, ' ');
  const words = (rest.match(/[A-Za-z0-9]+/g) ?? []).reduce((sum, w) => sum + Math.ceil(w.length / 4), 0);
  const other = (rest.match(/[^\sA-Za-z0-9]/g) ?? []).length;
  return cjk + words + Math.ceil(other / 4);
}

function fitContext(messages, maxTokens) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { messages: [], usedTokens: 0, dropped: 0, overBudget: false };
  }
  const cost = (m) => estimateTokens(m.content) + 4;
  let lastUser = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user') {
      lastUser = i;
      break;
    }
  }
  const keep = new Set();
  let used = 0;
  messages.forEach((m, i) => {
    if (m.role === 'system' || i === lastUser) {
      keep.add(i);
      used += cost(m);
    }
  });
  const overBudget = used > maxTokens;
  if (!overBudget) {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (keep.has(i)) continue;
      const c = cost(messages[i]);
      if (used + c <= maxTokens) {
        keep.add(i);
        used += c;
      }
    }
  }
  const result = messages.filter((_, i) => keep.has(i));
  return { messages: result, usedTokens: used, dropped: messages.length - result.length, overBudget };
}

// @tests
function msg(role, content) {
  return { role, content };
}
const budgetBase = [
  msg('system', '规则'),           // 2 + 4 = 6
  msg('user', '旧问题'),           // 3 + 4 = 7
  msg('assistant', '旧回答一二三'), // 6 + 4 = 10
  msg('user', '新问题'),           // 3 + 4 = 7  (最后一条 user，锚点)
];

await check('空输入返回空结果', () => {
  const r = fitContext([], 100);
  assertEqual(r.messages.length, 0);
  assertEqual(r.usedTokens, 0);
  assertEqual(r.dropped, 0);
  assertEqual(r.overBudget, false);
});

await check('保留 system 与最后一条 user 锚点', () => {
  const r = fitContext(budgetBase, 13);
  assertEqual(r.messages.length, 2);
  assertEqual(r.messages[0].role, 'system');
  assertEqual(r.messages[1].content, '新问题');
  assertEqual(r.usedTokens, 13);
  assertEqual(r.dropped, 2);
  assertEqual(r.overBudget, false);
});

await check('预算充足时尽量保留更多消息并维持原顺序', () => {
  const r = fitContext(budgetBase, 23);
  assertEqual(r.messages.length, 3);
  assertEqual(r.messages.map((m) => m.content).join('|'), '规则|旧回答一二三|新问题');
  assertEqual(r.usedTokens, 23);
  assertEqual(r.dropped, 1);
});

await check('从新到旧装入，装不下的跳过', () => {
  const input = [
    msg('system', '规则'),
    msg('user', '很旧很长的问题内容12345'),
    msg('assistant', '中'),
    msg('user', '新问题'),
  ];
  const r = fitContext(input, 30);
  const kinds = r.messages.map((m) => m.role).join(',');
  assertEqual(kinds, 'system,assistant,user');
  assert(r.usedTokens <= 30, '不应超过预算');
});

await check('锚点本身超预算时仍保留并标记 overBudget', () => {
  const input = [msg('system', '这是一段非常非常长的系统规则内容'), msg('user', '问题')];
  const r = fitContext(input, 5);
  assertEqual(r.messages.length, 2);
  assertEqual(r.overBudget, true);
  assertEqual(r.dropped, 0);
  assert(r.usedTokens > 5, 'usedTokens 应为真实开销');
});
