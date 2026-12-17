function checkBudget(used, limits) {
  const reasons = [];
  if (used.tokens > limits.tokens) reasons.push('tokens_exceeded');
  if (used.cost > limits.cost) reasons.push('cost_exceeded');
  if (used.tools > limits.tools) reasons.push('tool_calls_exceeded');
  return reasons;
}

function aggregateVotes(votes, quorum = 0.5, minVotes = 2) {
  const groups = new Map();
  let total = 0;
  for (const v of votes) {
    const w = Math.max(0, v.confidence ?? 1);
    if (!groups.has(v.choice)) groups.set(v.choice, [0, 0]);
    const g = groups.get(v.choice);
    g[0] += w;
    g[1] += 1;
    total += w;
  }
  if (votes.length < minVotes) return { decision: null, consensus: false, reason: 'insufficient_votes' };
  if (total <= 0) return { decision: null, consensus: false, reason: 'no_weight' };
  const top = [...groups.entries()].sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || a[0].localeCompare(b[0]))[0];
  const share = top[1][0] / total;
  if (share >= quorum) return { decision: top[0], consensus: true, reason: 'ok', share };
  return { decision: null, consensus: false, reason: 'no_quorum', share };
}

const reasons = checkBudget({ tokens: 122000, cost: 0.6, tools: 12 }, { tokens: 120000, cost: 1.0, tools: 30 });
console.log('budget reasons:', reasons.join(','));
const result = aggregateVotes(
  [{ choice: 'A', confidence: 1 }, { choice: 'A', confidence: 1 }, { choice: 'B', confidence: 3 }],
  0.6
);
console.log(`vote: ${result.decision} | consensus: ${result.consensus} | share: ${result.share.toFixed(2)}`);
