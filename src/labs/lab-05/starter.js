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
