// @starter
// 会话记忆摘要器：把消息列表压成结构化记忆，而不是一整段模糊摘要。
// messages: [{ role, content, name? }]
// 返回 { goal, facts: [{ name, summary }], decisions: string[], openQuestions: string[], lastAction }
// 规则：
// 1. goal：第一条 user 消息的 content（去首尾空白）；没有则为 ''
// 2. facts：来自 role === 'tool' 的消息，summary 为 content 压缩空白后截取前 60 个字符（超出加 '…'），name 为消息的 name 或 'tool'
// 3. decisions：来自 assistant 消息，按句切分（。！？!?\n），保留包含 '决定'、'采用' 或 '结论' 的句子（去掉句末标点，去重，最多 5 条）
// 4. openQuestions：来自 user / assistant 消息，按句切分，保留以 '?' 或 '？' 结尾，或包含 '待确认'、'待定'、'TODO' 的句子（去掉句末标点，去重，最多 5 条）
// 5. lastAction：最后一条非 system 消息的 `${role}: ${压缩空白后的前 40 字}`；没有则 ''
// 不修改入参；空数组时返回全空结构。
function summarizeSession(messages) {
  // TODO
  return { goal: '', facts: [], decisions: [], openQuestions: [], lastAction: '' };
}

// @solution
function flatten(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}
function splitKeepMark(text) {
  return (String(text ?? '').match(/[^。！？!?\n]+[。！？!?]?/g) ?? []).map((s) => s.trim()).filter(Boolean);
}
function stripEnd(text) {
  return text.replace(/[。！？!?。\s]+$/g, '').trim();
}

function summarizeSession(messages) {
  const list = Array.isArray(messages) ? messages : [];
  const goal = flatten((list.find((m) => m.role === 'user') || {}).content);

  const facts = [];
  const decisions = [];
  const openQuestions = [];
  const seenDecisions = new Set();
  const seenQuestions = new Set();

  for (const m of list) {
    const flat = flatten(m.content);
    if (m.role === 'tool') {
      facts.push({
        name: m.name || 'tool',
        summary: flat.length > 60 ? flat.slice(0, 60) + '…' : flat,
      });
    }
    if (m.role === 'assistant') {
      for (const raw of splitKeepMark(m.content)) {
        const s = stripEnd(raw);
        if (s && /(决定|采用|结论)/.test(s) && !seenDecisions.has(s) && decisions.length < 5) {
          seenDecisions.add(s);
          decisions.push(s);
        }
      }
    }
    if (m.role === 'user' || m.role === 'assistant') {
      for (const raw of splitKeepMark(m.content)) {
        const s = stripEnd(raw);
        const isQuestion = /[?？]$/.test(raw) || /(待确认|待定|TODO)/.test(s);
        if (s && isQuestion && !seenQuestions.has(s) && openQuestions.length < 5) {
          seenQuestions.add(s);
          openQuestions.push(s);
        }
      }
    }
  }

  let lastAction = '';
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].role !== 'system') {
      const flat = flatten(list[i].content);
      lastAction = `${list[i].role}: ${flat.length > 40 ? flat.slice(0, 40) + '…' : flat}`;
      break;
    }
  }
  return { goal, facts, decisions, openQuestions, lastAction };
}

// @tests
const sessionMsgs = [
  { role: 'system', content: '你是研究助理。' },
  { role: 'user', content: '帮我调研三家竞品的定价策略？' },
  { role: 'assistant', content: '我先检索公开资料。结论：竞品甲定位中端。' },
  { role: 'tool', name: 'search', content: '竞品甲定价 199 元，竞品乙定价 249 元。' },
  { role: 'assistant', content: '我决定采用价格带对比框架。渠道数据待确认。' },
  { role: 'user', content: '补充：只看企业版报价。是否包含折扣？' },
];

await check('提取目标与工具事实', () => {
  const r = summarizeSession(sessionMsgs);
  assertEqual(r.goal, '帮我调研三家竞品的定价策略？');
  assertEqual(r.facts.length, 1);
  assertEqual(r.facts[0].name, 'search');
  assert(r.facts[0].summary.includes('竞品甲定价 199 元'), '工具事实应包含原文摘要');
});

await check('提取决定句并忽略普通陈述', () => {
  const r = summarizeSession(sessionMsgs);
  assert(r.decisions.some((d) => d.includes('采用价格带对比框架')), '应提取含“决定/采用/结论”的句子');
  assert(r.decisions.some((d) => d.includes('竞品甲定位中端')), '应提取结论句');
  assert(!r.decisions.some((d) => d.includes('我先检索')), '不含关键词的句子不应进入 decisions');
});

await check('提取开放问题并去重', () => {
  const r = summarizeSession(sessionMsgs);
  assert(r.openQuestions.some((q) => q.includes('定价策略')), '应提取问句');
  assert(r.openQuestions.some((q) => q.includes('待确认')), '应提取含待确认的句子');
  assert(r.openQuestions.some((q) => q.includes('折扣')), '应提取最后一句问句');
  const dedup = summarizeSession([
    { role: 'user', content: '预算多少？预算多少？' },
    { role: 'assistant', content: '预算多少？' },
  ]);
  assertEqual(dedup.openQuestions.filter((q) => q.includes('预算多少')).length, 1);
});

await check('lastAction 取最后一条非 system 消息并截断', () => {
  const r = summarizeSession(sessionMsgs);
  assert(r.lastAction.startsWith('user: 补充：只看企业版报价'), 'lastAction 应来自最后一条用户消息');
  const longText = 'x'.repeat(80);
  const r2 = summarizeSession([
    { role: 'user', content: '开始' },
    { role: 'assistant', content: longText },
    { role: 'system', content: '尾随系统消息' },
  ]);
  assertEqual(r2.lastAction.length, 'assistant: '.length + 41);
  assert(r2.lastAction.endsWith('…'), '超长内容应以省略号结尾');
});

await check('空会话与无工具消息', () => {
  const empty = summarizeSession([]);
  assertEqual(JSON.stringify(empty), JSON.stringify({ goal: '', facts: [], decisions: [], openQuestions: [], lastAction: '' }));
  const noTool = summarizeSession([{ role: 'user', content: '你好' }, { role: 'assistant', content: '你好呀。' }]);
  assertEqual(noTool.facts.length, 0);
  assertEqual(noTool.goal, '你好');
});
