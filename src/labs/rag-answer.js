// @starter
// 带引用的检索回答：先打分，再决定“答”还是“拒答”。
function tokenize(text) {
  const lowered = String(text).toLowerCase();
  const latin = lowered.match(/[a-z0-9]+/g) ?? [];
  const chineseRuns = lowered.match(/[\u4e00-\u9fff]+/g) ?? [];
  const grams = [];
  for (const run of chineseRuns) {
    if (run.length === 1) grams.push(run);
    for (let i = 0; i < run.length - 1; i++) grams.push(run.slice(i, i + 2));
  }
  return [...new Set([...latin, ...grams])];
}

function scoreChunk(queryTokens, chunk) {
  // TODO：把 chunk.title 与 chunk.text 分词后，计算
  //       命中的查询词数量 / 查询词总数（0 到 1）
  return 0;
}

function answerWithCitations(query, chunks, { topK = 2, minScore = 0.25 } = {}) {
  // TODO 1：给每个 chunk 打 score
  // TODO 2：过滤掉 score < minScore 的片段，按 score 从高到低排序，取前 topK 个
  // TODO 3：没有命中 → { answer: '资料中没有足够依据。', citations: [] }
  // TODO 4：命中 → answer 为 '根据资料：' + 最高分片段的 text
  //         citations 为 [{ id, title, score }]，score 用 Number(score.toFixed(2)) 保留两位小数
  return { answer: '尚未实现', citations: [] };
}

// @solution
// 带引用的检索回答：先打分，再决定“答”还是“拒答”。
function tokenize(text) {
  const lowered = String(text).toLowerCase();
  const latin = lowered.match(/[a-z0-9]+/g) ?? [];
  const chineseRuns = lowered.match(/[\u4e00-\u9fff]+/g) ?? [];
  const grams = [];
  for (const run of chineseRuns) {
    if (run.length === 1) grams.push(run);
    for (let i = 0; i < run.length - 1; i++) grams.push(run.slice(i, i + 2));
  }
  return [...new Set([...latin, ...grams])];
}

function scoreChunk(queryTokens, chunk) {
  if (!queryTokens.length) return 0;
  const chunkTokens = new Set(tokenize(chunk.title + ' ' + chunk.text));
  const hits = queryTokens.filter((token) => chunkTokens.has(token)).length;
  return hits / queryTokens.length;
}

function answerWithCitations(query, chunks, { topK = 2, minScore = 0.25 } = {}) {
  const queryTokens = tokenize(query);
  const ranked = chunks
    .map((chunk) => ({ ...chunk, score: scoreChunk(queryTokens, chunk) }))
    .filter((chunk) => chunk.score >= minScore)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    return { answer: '资料中没有足够依据。', citations: [] };
  }

  const selected = ranked.slice(0, topK);
  return {
    answer: '根据资料：' + selected[0].text,
    citations: selected.map((chunk) => ({
      id: chunk.id,
      title: chunk.title,
      score: Number(chunk.score.toFixed(2)),
    })),
  };
}

// @tests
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
