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
