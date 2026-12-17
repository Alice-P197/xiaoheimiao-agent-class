// @starter
// Turn 守卫：Harness 用来判断「还能不能再跑一轮」的硬预算与健康检查。
// createTurnGuard({ maxTurns, maxTokens, maxToolCalls, maxRepeatedCalls = 2, maxConsecutiveErrors = 3 })
// 返回 { beginTurn({ tokens = 0 }), observeTool(signature, { ok = true } = {}), check(), reset() }
// 规则：
// - beginTurn：turns + 1，tokens += 非负 tokens（负数/NaN 按 0）
// - observeTool：toolCalls + 1；对相同 signature 的出现次数 + 1；
//   ok 为 true → errorStreak = 0；ok 为 false → errorStreak + 1
// - check() 返回 { action: 'continue' | 'stop', reasons: string[] }
//   reasons 按固定顺序：
//     turns >= maxTurns → 'max_turns'（达到即停）
//     tokens > maxTokens → 'token_budget'（严格大于）
//     toolCalls > maxToolCalls → 'tool_budget'
//     任一 signature 出现次数 > maxRepeatedCalls → 'stuck_repeat'
//     errorStreak >= maxConsecutiveErrors → 'error_streak'
//   action = reasons 为空 ? 'continue' : 'stop'
// - reset 清空全部计数
function createTurnGuard(options = {}) {
  // TODO
  return {
    beginTurn: () => {},
    observeTool: () => {},
    check: () => ({ action: 'continue', reasons: [] }),
    reset: () => {},
  };
}

// @solution
function createTurnGuard({
  maxTurns = Infinity,
  maxTokens = Infinity,
  maxToolCalls = Infinity,
  maxRepeatedCalls = 2,
  maxConsecutiveErrors = 3,
} = {}) {
  const state = {
    turns: 0,
    tokens: 0,
    toolCalls: 0,
    errorStreak: 0,
    signatures: new Map(),
  };
  return {
    beginTurn({ tokens = 0 } = {}) {
      state.turns += 1;
      state.tokens += Number.isFinite(tokens) && tokens > 0 ? tokens : 0;
    },
    observeTool(signature, { ok = true } = {}) {
      state.toolCalls += 1;
      state.signatures.set(signature, (state.signatures.get(signature) ?? 0) + 1);
      if (ok) state.errorStreak = 0;
      else state.errorStreak += 1;
    },
    check() {
      const reasons = [];
      if (state.turns >= maxTurns) reasons.push('max_turns');
      if (state.tokens > maxTokens) reasons.push('token_budget');
      if (state.toolCalls > maxToolCalls) reasons.push('tool_budget');
      for (const count of state.signatures.values()) {
        if (count > maxRepeatedCalls) {
          reasons.push('stuck_repeat');
          break;
        }
      }
      if (state.errorStreak >= maxConsecutiveErrors) reasons.push('error_streak');
      return { action: reasons.length === 0 ? 'continue' : 'stop', reasons };
    },
    reset() {
      state.turns = 0;
      state.tokens = 0;
      state.toolCalls = 0;
      state.errorStreak = 0;
      state.signatures.clear();
    },
  };
}

// @tests
await check('初始可继续，轮数达到上限即停', () => {
  const g = createTurnGuard({ maxTurns: 2, maxTokens: 10_000 });
  assertEqual(g.check().action, 'continue');
  g.beginTurn({ tokens: 100 });
  assertEqual(g.check().action, 'continue');
  g.beginTurn({ tokens: 100 });
  assertEqual(g.check().reasons.join(','), 'max_turns');
});

await check('token 与工具调用次数严格超过才停', () => {
  const g = createTurnGuard({ maxTurns: 99, maxTokens: 500, maxToolCalls: 2 });
  g.beginTurn({ tokens: 500 });
  g.observeTool('a');
  g.observeTool('b');
  assertEqual(g.check().action, 'continue');
  g.beginTurn({ tokens: 1 });
  assertEqual(g.check().reasons.join(','), 'token_budget');
  g.observeTool('c');
  const r = g.check();
  assertEqual(r.reasons.join(','), 'token_budget,tool_budget');
});

await check('相同签名重复超过阈值判定 stuck_repeat', () => {
  const g = createTurnGuard({ maxTurns: 99, maxRepeatedCalls: 2 });
  g.observeTool('search:{"q":"x"}');
  g.observeTool('search:{"q":"x"}');
  assertEqual(g.check().action, 'continue');
  g.observeTool('search:{"q":"x"}');
  assertEqual(g.check().reasons.join(','), 'stuck_repeat');
});

await check('不同签名不算重复', () => {
  const g = createTurnGuard({ maxTurns: 99, maxRepeatedCalls: 1 });
  g.observeTool('search:{"q":"x"}');
  g.observeTool('search:{"q":"y"}');
  g.observeTool('lookup:{"q":"x"}');
  assertEqual(g.check().action, 'continue');
});

await check('连续错误达到阈值，成功后清零', () => {
  const g = createTurnGuard({ maxTurns: 99, maxConsecutiveErrors: 2 });
  g.observeTool('t1', { ok: false });
  assertEqual(g.check().action, 'continue');
  g.observeTool('t2', { ok: true });
  g.observeTool('t3', { ok: false });
  assertEqual(g.check().action, 'continue');
  g.observeTool('t4', { ok: false });
  assertEqual(g.check().reasons.join(','), 'error_streak');
});

await check('多个原因按固定顺序返回，reset 清空计数', () => {
  const g = createTurnGuard({ maxTurns: 1, maxTokens: 10, maxToolCalls: 1, maxRepeatedCalls: 0, maxConsecutiveErrors: 1 });
  g.beginTurn({ tokens: 20 });
  g.observeTool('x', { ok: false });
  g.observeTool('x', { ok: false });
  const reasons = g.check().reasons;
  assertEqual(reasons[0], 'max_turns');
  assertEqual(reasons[1], 'token_budget');
  assertEqual(reasons[2], 'tool_budget');
  assertEqual(reasons[3], 'stuck_repeat');
  assertEqual(reasons[4], 'error_streak');
  g.reset();
  assertEqual(g.check().action, 'continue');
  g.beginTurn({ tokens: -5 });
  assertEqual(g.check().reasons.join(','), 'max_turns');
});
