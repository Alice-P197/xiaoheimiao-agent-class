// @starter
// 上下文组装器：按优先级把证据、记忆、历史塞进字符预算。
// input: { system, task, evidence = [{ id, text, score }], memories = [string], history = [{ role, content }] }
// 规则（预算按内容字符数计算：system + task + 被选内容长度之和）：
// 1. system 与 task 永远保留（即使超出预算）
// 2. evidence 按 score 降序（不改原数组；同分保持输入顺序），能放下整条就选，放不下跳过
// 3. memories 按给定顺序，能放下就选
// 4. history 从最新到最旧尝试，能放下就选；返回时保持原始时间顺序
// 5. 返回 { system, task, evidence: [选中的原对象], memories: [选中], history: [选中],
//           used, omitted: { evidence: [未选中的 evidence id], memories: 未选数量, history: 未选数量 } }
function assembleContext(input, budget) {
  // TODO
  return { system: '', task: '', evidence: [], memories: [], history: [], used: 0, omitted: { evidence: [], memories: 0, history: 0 } };
}

// @solution
function assembleContext(input, budget = Infinity) {
  const { system = '', task = '', evidence = [], memories = [], history = [] } = input || {};
  let used = String(system).length + String(task).length;

  const ranked = evidence
    .map((e, index) => ({ e, index }))
    .sort((a, b) => (b.e.score ?? 0) - (a.e.score ?? 0) || a.index - b.index);

  const pickedEvidence = [];
  const omittedEvidenceIds = [];
  for (const { e } of ranked) {
    const len = String(e.text ?? '').length;
    if (used + len <= budget) {
      pickedEvidence.push(e);
      used += len;
    } else {
      omittedEvidenceIds.push(e.id);
    }
  }

  const pickedMemories = [];
  for (const m of memories) {
    const len = String(m ?? '').length;
    if (used + len <= budget) {
      pickedMemories.push(m);
      used += len;
    }
  }

  const keepHistory = new Array(history.length).fill(false);
  for (let i = history.length - 1; i >= 0; i--) {
    const len = String(history[i].content ?? '').length;
    if (used + len <= budget) {
      keepHistory[i] = true;
      used += len;
    }
  }
  const pickedHistory = history.filter((_, i) => keepHistory[i]);

  return {
    system,
    task,
    evidence: pickedEvidence,
    memories: pickedMemories,
    history: pickedHistory,
    used,
    omitted: {
      evidence: omittedEvidenceIds,
      memories: memories.length - pickedMemories.length,
      history: history.length - pickedHistory.length,
    },
  };
}

// @tests
const assembleInput = {
  system: '规则',                 // 2
  task: '分析退款',               // 4  ⇒ 固定 6
  evidence: [
    { id: 'e1', text: '一'.repeat(10), score: 0.5 },
    { id: 'e2', text: '二'.repeat(20), score: 0.9 },
    { id: 'e3', text: '三'.repeat(15), score: 0.7 },
  ],
  memories: ['用户偏好简洁', '历史备注'], // 6 + 4
  history: [
    { role: 'user', content: '旧消息一' },       // 4
    { role: 'assistant', content: '旧消息二二' },  // 5
    { role: 'user', content: '最新消息' },        // 4
  ],
};

await check('预算充足时按优先级装入全部内容，证据按分数降序', () => {
  const r = assembleContext(assembleInput, 74);
  assertEqual(r.evidence.map((e) => e.id).join(','), 'e2,e3,e1');
  assertEqual(r.evidence[0].score, 0.9);
  assertEqual(r.omitted.evidence.length, 0);
  assertEqual(r.memories.length, 2);
  assertEqual(r.history.map((h) => h.content).join('|'), '旧消息一|旧消息二二|最新消息');
  assertEqual(r.used, 74);
  assertEqual(assembleInput.evidence[0].id, 'e1'); // 不修改原数组顺序
});

await check('预算受限时优先高分证据，低分证据被省略', () => {
  const r = assembleContext(assembleInput, 41);
  // 固定 6 + e2(20) = 26 + e3(15) = 41；e1(10) 装不下；后续 memories 与 history 也都放不下
  assertEqual(r.evidence.map((e) => e.id).join(','), 'e2,e3');
  assertEqual(r.omitted.evidence.join(','), 'e1');
  assertEqual(r.memories.length, 0);
  assertEqual(r.omitted.memories, 2);
  assertEqual(r.history.length, 0);
  assertEqual(r.omitted.history, 3);
  assertEqual(r.used, 41);
});

await check('历史从最新往旧装并保持时间顺序', () => {
  const historyOnly = {
    system: 'S',
    task: 'T',
    evidence: [],
    memories: [],
    history: [
      { role: 'user', content: '旧一' },
      { role: 'assistant', content: '旧二二' },
      { role: 'user', content: '最新' },
    ],
  };
  const mid = assembleContext(historyOnly, 7);
  assertEqual(mid.history.map((h) => h.content).join('|'), '旧二二|最新');
  assertEqual(mid.omitted.history, 1);
  const full = assembleContext(historyOnly, 9);
  assertEqual(full.history.map((h) => h.content).join('|'), '旧一|旧二二|最新');
});

await check('历史只能装下最新一条时省略其余', () => {
  const r = assembleContext({ ...assembleInput, memories: [] }, 31);
  // 固定 6 + e2(20) = 26；e3(15) 放不下，e1(10) 放不下；
  // h3(4) = 30 放得下，h2(5) = 35 放不下，h1(4) = 34 放不下
  assertEqual(r.evidence.map((e) => e.id).join(','), 'e2');
  assertEqual(r.history.length, 1);
  assertEqual(r.history[0].content, '最新消息');
  assertEqual(r.omitted.history, 2);
  assertEqual(r.omitted.memories, 0);
  assertEqual(r.used, 30);
});

await check('system 与 task 始终保留，即使超出预算', () => {
  const r = assembleContext(assembleInput, 3);
  assertEqual(r.system, '规则');
  assertEqual(r.task, '分析退款');
  assertEqual(r.used, 6);
  assertEqual(r.evidence.length, 0);
  assertEqual(r.memories.length, 0);
  assertEqual(r.history.length, 0);
});
