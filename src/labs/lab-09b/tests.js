const session = [
  { role: 'system', content: '你是研究助理，回答必须引用来源。' },
  { role: 'user', content: '任务：调研三家竞品并给出定价对比。' },
  { role: 'assistant', content: '我先检索市场数据与财报。' },
  { role: 'tool', name: 'search', content: '检索结果：竞品甲定价 199 元，竞品乙定价 249 元，竞品丙定价 179 元。' },
  { role: 'assistant', content: '已记录三家定价，继续核对渠道。' },
  { role: 'user', content: '补充：优先看企业版报价。' },
  { role: 'assistant', content: '结论：企业版定价需单独确认。' },
];

const chars = (list) => list.reduce((sum, m) => sum + String(m.content ?? '').length, 0);

await check('保留系统提示、任务锚点与最近消息，压缩中间历史', () => {
  const out = compactContext(session, { maxChars: 200, keepRecent: 2 });
  assert(chars(out) <= 200, '压缩后总字符数应不超过 200，实际 ' + chars(out));
  assertEqual(out[0].role, 'system');
  assertEqual(out[0].content, session[0].content);
  assertEqual(out[1].content, session[1].content);
  assertEqual(out[out.length - 1].content, session[6].content);
  assertEqual(out[out.length - 2].content, session[5].content);
  const summary = out.find((m) => typeof m.content === 'string' && m.content.startsWith('【历史摘要】'));
  assert(summary, '应生成一条以“【历史摘要】”开头的摘要消息');
  assert(summary.content.includes('tool:search'), '摘要应包含 tool:search 标签');
  assert(summary.content.includes('竞品甲'), '摘要应保留旧工具结果的关键词');
  assert(out.length < session.length, '消息条数应减少');
});

await check('预算紧张时先丢较旧的 recent，再截短摘要', () => {
  const out = compactContext(session, { maxChars: 110, keepRecent: 2 });
  assert(chars(out) <= 110, '压缩后总字符数应不超过 110，实际 ' + chars(out));
  assertEqual(out[0].content, session[0].content);
  assertEqual(out[1].content, session[1].content);
  assert(out[out.length - 1].content === session[6].content, '必须保留最近一条消息');
  assert(!out.some((m) => m.content === session[5].content), '较旧的 recent 应先被丢弃');
  const summary = out.find((m) => typeof m.content === 'string' && m.content.startsWith('【历史摘要】'));
  assert(summary, '预算仍应容纳截短后的摘要');
});

await check('没有旧消息时不生成摘要', () => {
  const short = session.slice(0, 2).concat([session[6]]);
  const out = compactContext(short, { maxChars: 200, keepRecent: 2 });
  assertEqual(out.length, 3);
  assertEqual(JSON.stringify(out.map((m) => m.content)), JSON.stringify(short.map((m) => m.content)));
  assert(!out.some((m) => m.content.includes('【历史摘要】')), '不应出现摘要');
});

await check('多条 system 消息全部保留且顺序不变', () => {
  const input = [
    { role: 'system', content: '规则 A' },
    { role: 'system', content: '规则 B' },
    { role: 'user', content: '任务锚点' },
    { role: 'assistant', content: '最近回复' },
  ];
  const out = compactContext(input, { maxChars: 200, keepRecent: 1 });
  assertEqual(out.length, 4);
  assertEqual(out[0].content, '规则 A');
  assertEqual(out[1].content, '规则 B');
  assertEqual(out[2].content, '任务锚点');
  assertEqual(out[3].content, '最近回复');
});

await check('不修改入参，空输入返回空数组', () => {
  const snapshot = JSON.stringify(session);
  compactContext(session, { maxChars: 120, keepRecent: 2 });
  assertEqual(JSON.stringify(session), snapshot);
  assertEqual(JSON.stringify(compactContext([])), '[]');
});
