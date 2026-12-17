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
