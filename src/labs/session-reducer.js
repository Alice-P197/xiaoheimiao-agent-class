// @starter
// 客户端会话 reducer（不可变）：驱动流式输出、工具审批与错误状态。
// state: { status, messages: [], draft: '', pending: null, error: null }
// status: 'idle' | 'streaming' | 'awaiting_permission' | 'tool_running' | 'done' | 'error' | 'cancelled'
// 初始 state 由 createInitialSession() 返回：{ status: 'idle', messages: [], draft: '', pending: null, error: null }
// 动作：
//   SEND { text }（仅 idle/done/error/cancelled）→ status 'streaming'，messages 追加 { role:'user', content:text }，draft ''，error null，pending null
//   DELTA { text }（仅 streaming）→ draft + text
//   ASSISTANT_DONE { toolCall? }（仅 streaming）→ messages 追加 { role:'assistant', content: draft }，draft ''
//       有 toolCall（对象）→ status 'awaiting_permission', pending toolCall；否则 status 'done', pending null
//   APPROVE（仅 awaiting_permission）→ status 'tool_running'，pending 保持不变
//   DENY（仅 awaiting_permission）→ messages 追加 { role:'tool', name: pending.name, content:'用户拒绝执行' }，
//        status 'streaming', pending null
//   TOOL_RESULT { content }（仅 tool_running）→ messages 追加 { role:'tool', name: pending.name, content }，
//        status 'streaming', pending null
//   CANCEL（streaming / awaiting_permission / tool_running）→ status 'cancelled', draft '', pending null
//   FAIL { message }（streaming / awaiting_permission / tool_running）→ status 'error', error message, pending null
//   RESET → 初始状态
// 不合法动作直接返回原 state 对象；所有合法迁移必须返回新对象且不修改旧 state。
function createInitialSession() {
  return { status: 'idle', messages: [], draft: '', pending: null, error: null };
}

function sessionReducer(state, action) {
  // TODO
  return state;
}

// @solution
function createInitialSession() {
  return { status: 'idle', messages: [], draft: '', pending: null, error: null };
}

function sessionReducer(state, action) {
  const type = action && action.type;
  if (type === 'RESET') return createInitialSession();

  const active = ['streaming', 'awaiting_permission', 'tool_running'];
  if (type === 'CANCEL' && active.includes(state.status)) {
    return { ...state, status: 'cancelled', draft: '', pending: null };
  }
  if (type === 'FAIL' && active.includes(state.status)) {
    return { ...state, status: 'error', error: action.message ?? 'unknown error', pending: null };
  }

  if (type === 'SEND' && ['idle', 'done', 'error', 'cancelled'].includes(state.status)) {
    return {
      ...state,
      status: 'streaming',
      messages: [...state.messages, { role: 'user', content: action.text ?? '' }],
      draft: '',
      pending: null,
      error: null,
    };
  }
  if (type === 'DELTA' && state.status === 'streaming') {
    return { ...state, draft: state.draft + (action.text ?? '') };
  }
  if (type === 'ASSISTANT_DONE' && state.status === 'streaming') {
    const messages = [...state.messages, { role: 'assistant', content: state.draft }];
    if (action.toolCall) {
      return { ...state, status: 'awaiting_permission', messages, draft: '', pending: action.toolCall };
    }
    return { ...state, status: 'done', messages, draft: '', pending: null };
  }
  if (type === 'APPROVE' && state.status === 'awaiting_permission') {
    return { ...state, status: 'tool_running' };
  }
  if (type === 'DENY' && state.status === 'awaiting_permission') {
    return {
      ...state,
      status: 'streaming',
      pending: null,
      messages: [...state.messages, { role: 'tool', name: state.pending?.name ?? 'tool', content: '用户拒绝执行' }],
    };
  }
  if (type === 'TOOL_RESULT' && state.status === 'tool_running') {
    return {
      ...state,
      status: 'streaming',
      pending: null,
      messages: [...state.messages, { role: 'tool', name: state.pending?.name ?? 'tool', content: action.content ?? '' }],
    };
  }
  return state;
}

// @tests
await check('完整流程：发送 → 流式 → 工具审批 → 执行 → 最终回答', () => {
  let s = createInitialSession();
  s = sessionReducer(s, { type: 'SEND', text: '查订单 A-1' });
  assertEqual(s.status, 'streaming');
  assertEqual(s.messages[0].content, '查订单 A-1');
  s = sessionReducer(s, { type: 'DELTA', text: '我先' });
  s = sessionReducer(s, { type: 'DELTA', text: '查一下。' });
  assertEqual(s.draft, '我先查一下。');
  s = sessionReducer(s, { type: 'ASSISTANT_DONE', toolCall: { name: 'lookup', args: { id: 'A-1' } } });
  assertEqual(s.status, 'awaiting_permission');
  assertEqual(s.pending.name, 'lookup');
  assertEqual(s.messages[1].content, '我先查一下。');
  assertEqual(s.draft, '');
  s = sessionReducer(s, { type: 'APPROVE' });
  assertEqual(s.status, 'tool_running');
  s = sessionReducer(s, { type: 'TOOL_RESULT', content: '{"status":"delivered"}' });
  assertEqual(s.status, 'streaming');
  assertEqual(s.messages[2].role, 'tool');
  assertEqual(s.messages[2].name, 'lookup');
  s = sessionReducer(s, { type: 'DELTA', text: '已签收。' });
  s = sessionReducer(s, { type: 'ASSISTANT_DONE' });
  assertEqual(s.status, 'done');
  assertEqual(s.messages[3].content, '已签收。');
});

await check('拒绝工具调用会写入工具消息并回到 streaming', () => {
  let s = { status: 'awaiting_permission', messages: [], draft: '', pending: { name: 'refund', args: {} }, error: null };
  s = sessionReducer(s, { type: 'DENY' });
  assertEqual(s.status, 'streaming');
  assertEqual(s.pending, null);
  assertEqual(s.messages[0].role, 'tool');
  assertEqual(s.messages[0].name, 'refund');
  assertEqual(s.messages[0].content, '用户拒绝执行');
});

await check('无工具调用时直接进入 done', () => {
  let s = sessionReducer(createInitialSession(), { type: 'SEND', text: '你好' });
  s = sessionReducer(s, { type: 'DELTA', text: '你好呀' });
  s = sessionReducer(s, { type: 'ASSISTANT_DONE' });
  assertEqual(s.status, 'done');
  assertEqual(s.pending, null);
});

await check('CANCEL 与 FAIL 只作用于进行中的状态', () => {
  let s = sessionReducer(createInitialSession(), { type: 'SEND', text: '任务' });
  s = sessionReducer(s, { type: 'DELTA', text: '部分输出' });
  const cancelled = sessionReducer(s, { type: 'CANCEL' });
  assertEqual(cancelled.status, 'cancelled');
  assertEqual(cancelled.draft, '');
  assert(sessionReducer(cancelled, { type: 'CANCEL' }) === cancelled, '终态 CANCEL 应被忽略');
  const failed = sessionReducer(s, { type: 'FAIL', message: '模型超时' });
  assertEqual(failed.status, 'error');
  assertEqual(failed.error, '模型超时');
  const restarted = sessionReducer(cancelled, { type: 'SEND', text: '重新开始' });
  assertEqual(restarted.status, 'streaming');
  assertEqual(restarted.error, null);
});

await check('不合法的动作返回原 state 对象', () => {
  const idle = createInitialSession();
  assert(sessionReducer(idle, { type: 'DELTA', text: 'x' }) === idle, 'idle 不能 DELTA');
  assert(sessionReducer(idle, { type: 'APPROVE' }) === idle, 'idle 不能 APPROVE');
  const streaming = sessionReducer(idle, { type: 'SEND', text: 'hi' });
  const snapshot = JSON.stringify(streaming);
  assert(sessionReducer(streaming, { type: 'SEND', text: 'again' }) === streaming, 'streaming 不能再次 SEND');
  assert(sessionReducer(streaming, { type: 'TOOL_RESULT', content: 'x' }) === streaming, 'streaming 不能 TOOL_RESULT');
  assertEqual(JSON.stringify(streaming), snapshot);
});

await check('RESET 回到初始状态', () => {
  const s = { status: 'done', messages: [{ role: 'user', content: 'x' }], draft: '', pending: null, error: null };
  const r = sessionReducer(s, { type: 'RESET' });
  assertEqual(JSON.stringify(r), JSON.stringify(createInitialSession()));
});
