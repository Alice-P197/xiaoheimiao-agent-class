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
