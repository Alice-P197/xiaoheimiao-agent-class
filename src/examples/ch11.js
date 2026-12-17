function runGraph(nodes, edges, start, maxSteps = 10) {
  let state = {};
  const path = [];
  let current = start;
  while (current !== 'END') {
    if (path.length >= maxSteps) return { status: 'max_steps', state, path };
    state = { ...state, ...(nodes[current](state) ?? {}) };
    path.push(current);
    const nxt = edges[current];
    current = typeof nxt === 'function' ? nxt(state) : nxt;
  }
  return { status: 'done', state, path };
}

const nodes = {
  draft: (s) => ({ revisions: (s.revisions ?? 0) + 1 }),
  review: (s) => ({ score: Math.min(10, s.revisions * 4 + 2) }),
};
const edges = {
  draft: 'review',
  review: (s) => (s.score >= 8 ? 'END' : 'draft'),
};
const { status, state, path } = runGraph(nodes, edges, 'draft');
console.log('status:', status);
console.log('path:', path.join('>'));
console.log('final score:', state.score, '| steps:', path.length);
