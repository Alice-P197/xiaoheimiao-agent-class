// @starter
// 投票与共识聚合：按置信度加权，检查法定人数与最低票数。
// aggregateVotes(votes, { quorum = 0.5, minVotes = 2 } = {})
// votes: [{ agent, choice, confidence = 1 }]  // confidence 为非负数权重
// 返回 { consensus, decision, reason, tally, totalWeight }
// 规则：
// - 票数（votes.length）< minVotes → reason 'insufficient_votes', consensus false, decision null（tally 仍统计）
// - 每票权重 = confidence（缺省 1；负数或非法按 0 处理）
// - 按 choice 汇总 weight 与 count；tally 按 weight 降序、count 降序、choice 字典序升序排序
//   tally 元素 { choice, weight, count }；weight 与 totalWeight 四舍五入到 4 位小数
// - totalWeight <= 0 → reason 'no_weight', consensus false, decision null
// - 第一名 weight / totalWeight >= quorum → consensus true, decision 为第一名 choice, reason 'ok'
//   否则 consensus false, decision null, reason 'no_quorum'
function aggregateVotes(votes, { quorum = 0.5, minVotes = 2 } = {}) {
  // TODO
  return { consensus: false, decision: null, reason: 'not_implemented', tally: [], totalWeight: 0 };
}

// @solution
function aggregateVotes(votes, { quorum = 0.5, minVotes = 2 } = {}) {
  const list = Array.isArray(votes) ? votes : [];
  const groups = new Map();
  let rawTotal = 0;
  for (const v of list) {
    const weight = v.confidence === undefined ? 1 : Number.isFinite(v.confidence) ? Math.max(0, v.confidence) : 0;
    if (!groups.has(v.choice)) groups.set(v.choice, { choice: v.choice, weight: 0, count: 0 });
    const g = groups.get(v.choice);
    g.weight += weight;
    g.count += 1;
    rawTotal += weight;
  }
  const round4 = (n) => Math.round(n * 1e4) / 1e4;
  const tally = [...groups.values()]
    .map((g) => ({ choice: g.choice, weight: round4(g.weight), count: g.count }))
    .sort((a, b) => b.weight - a.weight || b.count - a.count || String(a.choice).localeCompare(String(b.choice)));
  const totalWeight = round4(rawTotal);

  if (list.length < minVotes) {
    return { consensus: false, decision: null, reason: 'insufficient_votes', tally, totalWeight };
  }
  if (rawTotal <= 0) {
    return { consensus: false, decision: null, reason: 'no_weight', tally, totalWeight };
  }
  const top = tally[0];
  if (top.weight / rawTotal >= quorum) {
    return { consensus: true, decision: top.choice, reason: 'ok', tally, totalWeight };
  }
  return { consensus: false, decision: null, reason: 'no_quorum', tally, totalWeight };
}

// @tests
await check('简单多数达成共识', () => {
  const r = aggregateVotes([
    { agent: 'market', choice: 'A' },
    { agent: 'pricing', choice: 'A' },
    { agent: 'tech', choice: 'B' },
  ]);
  assertEqual(r.consensus, true);
  assertEqual(r.decision, 'A');
  assertEqual(r.reason, 'ok');
  assertEqual(r.tally[0].choice, 'A');
  assertEqual(r.tally[0].weight, 2);
  assertEqual(r.totalWeight, 3);
});

await check('置信度加权可以改变结论', () => {
  const r = aggregateVotes(
    [
      { agent: 'a', choice: 'A', confidence: 1 },
      { agent: 'b', choice: 'A', confidence: 1 },
      { agent: 'c', choice: 'B', confidence: 3 },
    ],
    { quorum: 0.6 }
  );
  assertEqual(r.decision, 'B');
  assertEqual(r.tally[0].choice, 'B');
});

await check('未达到 quorum 时不形成共识', () => {
  const r = aggregateVotes(
    [
      { agent: 'a', choice: 'A', confidence: 1 },
      { agent: 'b', choice: 'B', confidence: 1 },
      { agent: 'c', choice: 'C', confidence: 1 },
    ],
    { quorum: 0.5 }
  );
  assertEqual(r.consensus, false);
  assertEqual(r.decision, null);
  assertEqual(r.reason, 'no_quorum');
  assertEqual(r.tally.map((t) => t.choice).join(','), 'A,B,C');
});

await check('票数不足 minVotes', () => {
  const r = aggregateVotes([{ choice: 'A' }]);
  assertEqual(r.consensus, false);
  assertEqual(r.reason, 'insufficient_votes');
  assertEqual(r.tally.length, 1);
  const one = aggregateVotes([{ choice: 'A' }], { minVotes: 1 });
  assertEqual(one.consensus, true);
  assertEqual(one.decision, 'A');
});

await check('同分按票数、再按字典序确定性排序', () => {
  const r = aggregateVotes(
    [
      { choice: 'beta', confidence: 1 },
      { choice: 'alpha', confidence: 1 },
      { choice: 'alpha', confidence: 1 },
      { choice: 'beta', confidence: 1 },
    ],
    { quorum: 0.9 }
  );
  assertEqual(r.consensus, false);
  assertEqual(r.tally[0].choice, 'alpha');
  const tie = aggregateVotes([{ choice: 'zeta' }, { choice: 'alpha' }], { quorum: 0.9 });
  assertEqual(tie.tally[0].choice, 'alpha');
});

await check('总权重为 0 时返回 no_weight', () => {
  const r = aggregateVotes([
    { choice: 'A', confidence: 0 },
    { choice: 'B', confidence: 0 },
  ]);
  assertEqual(r.consensus, false);
  assertEqual(r.reason, 'no_weight');
  assertEqual(r.totalWeight, 0);
});
