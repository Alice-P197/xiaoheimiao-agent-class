const initial = () => ({ status: 'idle', messages: [], draft: '', pending: null });
const ACTIVE = ['streaming', 'awaiting_permission', 'tool_running'];

function reduceState(state, action, data = {}) {
  const { status } = state;
  if (action === 'RESET') return initial();
  if (action === 'CANCEL' && ACTIVE.includes(status)) {
    return { ...state, status: 'cancelled', draft: '', pending: null };
  }
  if (action === 'SEND' && ['idle', 'done', 'error', 'cancelled'].includes(status)) {
    return {
      ...state,
      status: 'streaming',
      messages: [...state.messages, { role: 'user', content: data.text }],
      draft: '',
      pending: null,
    };
  }
  if (action === 'DELTA' && status === 'streaming') return { ...state, draft: state.draft + data.text };
  if (action === 'ASSISTANT_DONE' && status === 'streaming') {
    const messages = [...state.messages, { role: 'assistant', content: state.draft }];
    if (data.tool) return { ...state, status: 'awaiting_permission', messages, draft: '', pending: data.tool };
    return { ...state, status: 'done', messages, draft: '', pending: null };
  }
  if (action === 'APPROVE' && status === 'awaiting_permission') return { ...state, status: 'tool_running' };
  if (action === 'TOOL_RESULT' && status === 'tool_running') {
    const messages = [...state.messages, { role: 'tool', name: state.pending.name, content: data.content }];
    return { ...state, status: 'streaming', messages, pending: null };
  }
  return state;
}

let state = initial();
const steps = [
  ['SEND', { text: '查订单 A-1' }],
  ['DELTA', { text: '我先查一下。' }],
  ['ASSISTANT_DONE', { tool: { name: 'lookup' } }],
  ['APPROVE', {}],
  ['TOOL_RESULT', { content: '{"status":"delivered"}' }],
  ['DELTA', { text: '已签收。' }],
  ['ASSISTANT_DONE', {}],
];
const statuses = [state.status];
for (const [action, data] of steps) {
  state = reduceState(state, action, data);
  statuses.push(state.status);
}
console.log(statuses.join(' -> '));
console.log(`messages: ${state.messages.length} | draft_len: ${state.draft.length}`);
