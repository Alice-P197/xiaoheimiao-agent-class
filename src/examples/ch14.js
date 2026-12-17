const INITIAL = { phase: 'idle', turn: 0, pending: 0 };
const ACTIVE = new Set(['idle', 'thinking', 'awaiting_permission', 'executing']);

function transition(state, event, data = {}) {
  const { phase } = state;
  if (event === 'RESET') return { ...INITIAL };
  if (!ACTIVE.has(phase)) return state;
  if (event === 'CANCEL') return { ...state, phase: 'cancelled', pending: 0 };
  if (event === 'START' && phase === 'idle') return { ...state, phase: 'thinking', turn: 1 };
  if (phase === 'thinking') {
    if (event === 'TOOL_CALLS' && data.count > 0) {
      return { ...state, phase: data.needsPermission ? 'awaiting_permission' : 'executing', pending: data.count };
    }
    if (event === 'FINAL') return { ...state, phase: 'done', pending: 0 };
  }
  if (phase === 'awaiting_permission') {
    if (event === 'APPROVE') return { ...state, phase: 'executing' };
    if (event === 'DENY') return { ...state, phase: 'thinking', pending: 0 };
  }
  if (phase === 'executing' && event === 'TOOLS_DONE') {
    return { ...state, phase: 'thinking', turn: state.turn + 1, pending: 0 };
  }
  return state;
}

let state = { ...INITIAL };
const path = [state.phase];
for (const [event, data] of [
  ['START', {}],
  ['TOOL_CALLS', { count: 1, needsPermission: true }],
  ['APPROVE', {}],
  ['TOOLS_DONE', {}],
  ['FINAL', {}],
]) {
  state = transition(state, event, data);
  path.push(state.phase);
}
console.log(path.join(' -> '));
console.log(`turns=${state.turn} pending=${state.pending}`);
