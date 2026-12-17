// 生成—评审—修订环：带条件边与最大迭代次数的质量环。
function parseReview(text) {
  const cleaned = String(text ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const data = JSON.parse(cleaned);
  return {
    score: Number(data.score),
    passed: data.passed === true,
    issues: Array.isArray(data.issues) ? data.issues : [],
  };
}

async function runReviewLoop(topic, llm, { maxRevisions = 2, passingScore = 8 } = {}) {
  const history = [];
  let draft = '';
  let review = { score: 0, passed: false, issues: [] };
  let turn = 0;

  for (let round = 1; round <= maxRevisions + 1; round++) {
    const prompt =
      round === 1
        ? '请撰写：' + topic
        : '请根据以下问题修订草稿。\n草稿：\n' + draft + '\n问题：\n- ' + review.issues.join('\n- ');

    const draftRes = await llm.chat({
      messages: [{ role: 'user', content: prompt }],
      turn: ++turn,
    });
    draft = draftRes.content;

    const reviewRes = await llm.chat({
      messages: [{ role: 'user', content: '请评审以下草稿：\n' + draft }],
      turn: ++turn,
    });

    try {
      review = parseReview(reviewRes.content);
    } catch (err) {
      review = { score: 0, passed: false, issues: ['评审输出无法解析'] };
    }

    history.push({ round, draft, review });

    if (review.passed === true && review.score >= passingScore) {
      return { status: 'passed', draft, rounds: round, issues: review.issues, history };
    }
  }

  return { status: 'max_revisions', draft, rounds: maxRevisions + 1, issues: review.issues, history };
}
