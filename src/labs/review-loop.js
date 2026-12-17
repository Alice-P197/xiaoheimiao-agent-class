// @starter
// 生成—评审—修订环：带条件边与最大迭代次数的质量环。
// 轮次从 1 开始，最多 1 + maxRevisions 轮；每轮两次调用：
//   奇数 turn：生成（第 1 轮）或修订（后续轮）
//   偶数 turn：评审
async function runReviewLoop(topic, llm, { maxRevisions = 2, passingScore = 8 } = {}) {
  const history = [];
  let draft = '';
  let review = { score: 0, passed: false, issues: [] };
  let turn = 0;

  for (let round = 1; round <= maxRevisions + 1; round++) {
    // TODO 1：生成/修订提示词
    //   第 1 轮：'请撰写：' + topic
    //   后续轮：包含上一版 draft，且包含 review.issues 中的每条问题
    //   调用 llm.chat({ messages: [{ role: 'user', content: 提示词 }], turn: ++turn }) 得到新 draft

    // TODO 2：评审提示词包含 draft，调用 turn: ++turn 得到评审文本
    //   解析 JSON（允许 ```json 围栏）：{ score, passed, issues }
    //   解析失败视为 { score: 0, passed: false, issues: ['评审输出无法解析'] }

    // TODO 3：history.push({ round, draft, review })
    //   当 passed === true 且 score >= passingScore → 返回
    //   { status: 'passed', draft, rounds: round, issues: review.issues, history }
  }

  // TODO 4：轮次用尽 → { status: 'max_revisions', draft, rounds: maxRevisions + 1, issues: review.issues, history }
  return { status: 'max_revisions', draft, rounds: 0, issues: [], history };
}

// @solution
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

// @tests
await check('一次通过时不进入修订分支', async () => {
  const prompts = [];
  const llm = new MockLLM(({ turn, messages }) => {
    prompts.push(messages[0].content);
    return turn === 1
      ? { say: '草稿 v1：完整的行业分析。' }
      : { say: '```json\n{"score":9,"passed":true,"issues":[]}\n```' };
  });
  const res = await runReviewLoop('城市低空经济', llm);
  assertEqual(res.status, 'passed');
  assertEqual(res.rounds, 1);
  assertEqual(res.history.length, 1);
  assertEqual(llm.calls, 2);
  assert(prompts[0].includes('城市低空经济'), '生成提示词应包含主题');
  assert(prompts[1].includes('草稿 v1'), '评审提示词应包含草稿');
});

await check('评审不通过时带着问题修订一次', async () => {
  const prompts = [];
  const llm = new MockLLM(({ turn, messages }) => {
    prompts.push(messages[0].content);
    if (turn === 1) return { say: '草稿 v1' };
    if (turn === 2) {
      return { say: '```json\n{"score":6,"passed":false,"issues":["缺少市场规模数据"]}\n```' };
    }
    if (turn === 3) {
      assert(messages[0].content.includes('草稿 v1'), '修订提示词应包含上一版草稿');
      assert(messages[0].content.includes('缺少市场规模数据'), '修订提示词应包含评审问题');
      return { say: '草稿 v2：已补充市场规模数据。' };
    }
    return { say: '{"score":9,"passed":true,"issues":[]}' };
  });

  const res = await runReviewLoop('城市低空经济', llm);
  assertEqual(res.status, 'passed');
  assertEqual(res.rounds, 2);
  assertEqual(res.draft, '草稿 v2：已补充市场规模数据。');
  assertEqual(res.history.length, 2);
  assertEqual(res.history[0].review.issues[0], '缺少市场规模数据');
  assertEqual(res.history[1].review.score, 9);
  assertEqual(llm.calls, 4);
});

await check('超过最大修订次数后停止', async () => {
  const llm = new MockLLM(({ turn }) => {
    if (turn % 2 === 1) return { say: '草稿第 ' + (turn + 1) / 2 + ' 版' };
    return { say: '{"score":5,"passed":false,"issues":["仍然缺少来源引用"]}' };
  });
  const res = await runReviewLoop('城市低空经济', llm, { maxRevisions: 1 });
  assertEqual(res.status, 'max_revisions');
  assertEqual(res.rounds, 2);
  assertEqual(res.history.length, 2);
  assertEqual(res.issues[0], '仍然缺少来源引用');
  assertEqual(llm.calls, 4);
});

await check('passed 与 score 必须同时达标', async () => {
  const first = new MockLLM(({ turn }) => {
    if (turn === 1) return { say: 'v1' };
    if (turn === 2) return { say: '{"score":9,"passed":false,"issues":["事实错误"]}' };
    if (turn === 3) return { say: 'v2' };
    return { say: '{"score":9,"passed":true,"issues":[]}' };
  });
  const res1 = await runReviewLoop('主题', first);
  assertEqual(res1.status, 'passed');
  assertEqual(res1.rounds, 2);

  const second = new MockLLM(({ turn }) => {
    if (turn === 1) return { say: 'v1' };
    return { say: '{"score":7,"passed":true,"issues":[]}' };
  });
  const res2 = await runReviewLoop('主题', second, { maxRevisions: 0 });
  assertEqual(res2.status, 'max_revisions');
  assertEqual(res2.rounds, 1);
  assertEqual(second.calls, 2);
});

await check('评审输出无法解析时视为未通过', async () => {
  const llm = new MockLLM(({ turn }) => {
    if (turn === 1) return { say: 'v1' };
    return { say: '我觉得写得不错，应该能过。' };
  });
  const res = await runReviewLoop('主题', llm, { maxRevisions: 0 });
  assertEqual(res.status, 'max_revisions');
  assert(res.issues.length === 1 && res.issues[0].includes('无法解析'), '应给出解析失败的问题');
});
