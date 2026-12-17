// @starter
// Turn 生命周期状态机（不可变 reducer）：transitionTurn(state, event) → nextState
// state: { phase, turn, pendingTools, error }
// phase 取值：'idle' | 'thinking' | 'awaiting_permission' | 'executing' | 'done' | 'failed' | 'cancelled'
// 初始：{ phase: 'idle', turn: 0, pendingTools: 0, error: null }
// 事件与迁移（不合法的事件返回原 state 对象，不修改入参）：
//   START（仅 idle）→ phase 'thinking', turn 1, error null
//   TOOL_CALLS { count, needsPermission }（仅 thinking，count > 0）→ phase = needsPermission ? 'awaiting_permission' : 'executing'；pendingTools = count
//   FINAL（仅 thinking）→ phase 'done', pendingTools 0
//   APPROVE（仅 awaiting_permission）→ phase 'executing'
//   DENY（仅 awaiting_permission）→ phase 'thinking', pendingTools 0
//   TOOLS_DONE（仅 executing）→ phase 'thinking', turn + 1, pendingTools 0
//   CANCEL（任何非终态：idle/thinking/awaiting_permission/executing）→ phase 'cancelled', pendingTools 0
//   ERROR { message }（任何非终态）→ phase 'failed', error message, pendingTools 0
//   RESET → 初始状态
// 终态：done / failed / cancelled 只能被 RESET 离开。
function transitionTurn(state, event) {
  // TODO
  return state;
}

// @solution
const INITIAL = { phase: 'idle', turn: 0, pendingTools: 0, error: null };
const ACTIVE = new Set(['idle', 'thinking', 'awaiting_permission', 'executing']);

function transitionTurn(state, event) {
  const type = event && event.type;
  if (type === 'RESET') return { ...INITIAL };
  if (!ACTIVE.has(state.phase)) return state;
  if (type === 'CANCEL') return { ...state, phase: 'cancelled', pendingTools: 0 };
  if (type === 'ERROR') return { ...state, phase: 'failed', error: event.message ?? 'unknown error', pendingTools: 0 };

  if (state.phase === 'idle' && type === 'START') {
    return { ...state, phase: 'thinking', turn: 1, pendingTools: 0, error: null };
  }
  if (state.phase === 'thinking') {
    if (type === 'TOOL_CALLS' && event.count > 0) {
      return {
        ...state,
        phase: event.needsPermission ? 'awaiting_permission' : 'executing',
        pendingTools: event.count,
      };
    }
    if (type === 'FINAL') return { ...state, phase: 'done', pendingTools: 0 };
  }
  if (state.phase === 'awaiting_permission') {
    if (type === 'APPROVE') return { ...state, phase: 'executing' };
    if (type === 'DENY') return { ...state, phase: 'thinking', pendingTools: 0 };
  }
  if (state.phase === 'executing' && type === 'TOOLS_DONE') {
    return { ...state, phase: 'thinking', turn: state.turn + 1, pendingTools: 0 };
  }
  return state;
}

// @tests
await check('从 idle 启动并处理一次带权限确认的工具调用', () => {
  let s = transitionTurn(INITIAL, { type: 'START' });
  assertEqual(s.phase, 'thinking');
  assertEqual(s.turn, 1);
  s = transitionTurn(s, { type: 'TOOL_CALLS', count: 2, needsPermission: true });
  assertEqual(s.phase, 'awaiting_permission');
  assertEqual(s.pendingTools, 2);
  s = transitionTurn(s, { type: 'APPROVE' });
  assertEqual(s.phase, 'executing');
  s = transitionTurn(s, { type: 'TOOLS_DONE' });
  assertEqual(s.phase, 'thinking');
  assertEqual(s.turn, 2);
  assertEqual(s.pendingTools, 0);
  s = transitionTurn(s, { type: 'FINAL' });
  assertEqual(s.phase, 'done');
});

await check('无需确认的工具直接进入 executing', () => {
  let s = transitionTurn(INITIAL, { type: 'START' });
  s = transitionTurn(s, { type: 'TOOL_CALLS', count: 1, needsPermission: false });
  assertEqual(s.phase, 'executing');
  assertEqual(s.pendingTools, 1);
});

await check('拒绝工具调用回到 thinking', () => {
  let s = { phase: 'awaiting_permission', turn: 1, pendingTools: 1, error: null };
  s = transitionTurn(s, { type: 'DENY' });
  assertEqual(s.phase, 'thinking');
  assertEqual(s.pendingTools, 0);
});

await check('非法迁移返回同一个 state 对象且不修改入参', () => {
  const idle = { ...INITIAL };
  assert(transitionTurn(idle, { type: 'FINAL' }) === idle, 'idle 不能直接 FINAL');
  assert(transitionTurn(idle, { type: 'TOOLS_DONE' }) === idle, 'idle 不能 TOOLS_DONE');
  const thinking = { phase: 'thinking', turn: 1, pendingTools: 0, error: null };
  const snapshot = JSON.stringify(thinking);
  assert(transitionTurn(thinking, { type: 'TOOL_CALLS', count: 0, needsPermission: false }) === thinking, 'count 为 0 应忽略');
  assert(transitionTurn(thinking, { type: 'APPROVE' }) === thinking, 'thinking 不能 APPROVE');
  assertEqual(JSON.stringify(thinking), snapshot);
});

await check('CANCEL 与 ERROR 可用于所有非终态，终态不可离开', () => {
  const thinking = { phase: 'thinking', turn: 2, pendingTools: 1, error: null };
  assertEqual(transitionTurn(thinking, { type: 'CANCEL' }).phase, 'cancelled');
  const failed = transitionTurn(thinking, { type: 'ERROR', message: '模型超时' });
  assertEqual(failed.phase, 'failed');
  assertEqual(failed.error, '模型超时');
  assert(transitionTurn(failed, { type: 'START' }) === failed, 'failed 只能 RESET');
  assert(transitionTurn(failed, { type: 'CANCEL' }) === failed, '终态不能 CANCEL');
});

await check('RESET 回到初始状态', () => {
  const done = { phase: 'done', turn: 3, pendingTools: 0, error: null };
  const r = transitionTurn(done, { type: 'RESET' });
  assertEqual(JSON.stringify(r), JSON.stringify({ phase: 'idle', turn: 0, pendingTools: 0, error: null }));
});
