const chunks = [
  { id: 'refund-time', title: '退款到账说明', text: '退款到账时间：审核通过后 7 个工作日内原路退回。' },
  { id: 'invoice', title: '发票开具', text: '发票将在订单完成后 3 个工作日内开具并发送到邮箱。' },
  { id: 'shipping', title: '发货规则', text: '现货订单在付款后 48 小时内发货，偏远地区可能延迟。' },
  { id: 'refund-rule', title: '退货条件', text: '签收后 7 天内可申请无理由退货，生鲜类商品除外。' },
];

await check('相似度分数在 0 到 1 之间', () => {
  const full = scoreChunk(tokenize('退款 到账'), { title: '', text: '退款到账' });
  assertEqual(Number(full.toFixed(2)), 1);
  const zero = scoreChunk(tokenize('天气'), { title: '', text: '退款到账' });
  assertEqual(zero, 0);
});

await check('命中文档排第一，并附带引用', () => {
  const res = answerWithCitations('退款多久到账', chunks);
  assert(res.answer.startsWith('根据资料：'), 'answer 应以“根据资料：”开头');
  assert(res.answer.includes('7 个工作日'), 'answer 应包含退款到账说明');
  assertEqual(res.citations.length, 1);
  assertEqual(res.citations[0].id, 'refund-time');
  assertEqual(res.citations[0].title, '退款到账说明');
  assertEqual(res.citations[0].score, 0.4);
});

await check('没有足够依据时明确拒答', () => {
  const res = answerWithCitations('今天天气怎么样', chunks);
  assertEqual(res.answer, '资料中没有足够依据。');
  assertEqual(res.citations.length, 0);
});

await check('topK 控制引用数量，阈值过滤弱相关片段', () => {
  const two = answerWithCitations('退货 退款', chunks, { topK: 2 });
  assertEqual(two.citations.length, 2);
  const ids = two.citations.map((c) => c.id).sort().join(',');
  assertEqual(ids, 'refund-rule,refund-time');

  const one = answerWithCitations('退货 退款', chunks, { topK: 1 });
  assertEqual(one.citations.length, 1);

  const strict = answerWithCitations('发票怎么开', chunks, { minScore: 0.3 });
  assertEqual(strict.citations.length, 0);
  assertEqual(strict.answer, '资料中没有足够依据。');
});

await check('空查询或标点查询直接拒答', () => {
  const res = answerWithCitations('？？？', chunks);
  assertEqual(res.answer, '资料中没有足够依据。');
  assertEqual(res.citations.length, 0);
});
