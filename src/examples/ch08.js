function tokenize(text) {
  const lowered = String(text).toLowerCase();
  const latin = lowered.match(/[a-z0-9]+/g) ?? [];
  const grams = [];
  for (const run of lowered.match(/[\u4e00-\u9fff]+/g) ?? []) {
    if (run.length === 1) grams.push(run);
    for (let i = 0; i < run.length - 1; i += 1) grams.push(run.slice(i, i + 2));
  }
  return [...new Set([...latin, ...grams])].sort();
}

function answer(query, chunks, topK = 2, minScore = 0.25) {
  const q = tokenize(query);
  const scored = chunks
    .map((c) => {
      const words = new Set(tokenize(c.title + ' ' + c.text));
      const hits = q.filter((t) => words.has(t)).length;
      return { ...c, score: q.length ? hits / q.length : 0 };
    })
    .filter((c) => c.score >= minScore)
    .sort((a, b) => b.score - a.score);
  if (scored.length === 0) return { text: '资料中没有足够依据。', cites: [] };
  const top = scored.slice(0, topK);
  return { text: '根据资料：' + top[0].text, cites: top.map((c) => [c.id, Number(c.score.toFixed(2))]) };
}

const chunks = [
  { id: 'refund-time', title: '退款到账说明', text: '退款到账时间：审核通过后 7 个工作日内原路退回。' },
  { id: 'invoice', title: '发票开具', text: '发票将在订单完成后 3 个工作日内开具。' },
  { id: 'refund-rule', title: '退货条件', text: '签收后 7 天内可申请无理由退货。' },
];
for (const query of ['退款多久到账', '今天天气怎么样']) {
  const { text, cites } = answer(query, chunks);
  console.log(`Q: ${query}`);
  console.log('A:', text);
  console.log('citations:', cites.map(([id, s]) => `${id}=${s.toFixed(2)}`).join(', ') || 'none');
}
