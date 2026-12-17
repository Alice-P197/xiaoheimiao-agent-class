// @starter
// 预算与截止时间守卫：统一管理 token、费用、工具调用次数与墙钟时间。
// createBudgetGuard({ maxTokens, maxCostUsd, maxToolCalls, deadlineMs, now = () => Date.now() })
// 返回 { charge(usage), check(), snapshot() }
// 规则：
// - start = now()；used 初始 { tokens: 0, costUsd: 0, toolCalls: 0 }
// - charge({ tokens = 0, costUsd = 0, toolCalls = 0 })：累加（负数按 0 处理，NaN 按 0），返回 snapshot()
// - check() 返回 { ok, reasons }；reasons 按固定顺序列出：
//     used.tokens > maxTokens → 'tokens_exceeded'（超过，不含等于）
//     used.costUsd > maxCostUsd → 'cost_exceeded'
//     used.toolCalls > maxToolCalls → 'tool_calls_exceeded'
//     now() - start >= deadlineMs → 'deadline_exceeded'
//   ok = reasons.length === 0
// - snapshot() 返回 { used: {...}, remaining: { tokens, costUsd, toolCalls, timeMs }, ok, reasons }
//   remaining 各项 = 上限 - 已用（timeMs 用 now() 计算），允许为负
function createBudgetGuard(options = {}) {
  // TODO
  return {
    charge: () => ({}),
    check: () => ({ ok: false, reasons: ['not_implemented'] }),
    snapshot: () => ({}),
  };
}

// @solution
function createBudgetGuard({
  maxTokens = Infinity,
  maxCostUsd = Infinity,
  maxToolCalls = Infinity,
  deadlineMs = Infinity,
  now = () => Date.now(),
} = {}) {
  const start = now();
  const used = { tokens: 0, costUsd: 0, toolCalls: 0 };
  const nonNeg = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

  const check = () => {
    const reasons = [];
    if (used.tokens > maxTokens) reasons.push('tokens_exceeded');
    if (used.costUsd > maxCostUsd) reasons.push('cost_exceeded');
    if (used.toolCalls > maxToolCalls) reasons.push('tool_calls_exceeded');
    if (now() - start >= deadlineMs) reasons.push('deadline_exceeded');
    return { ok: reasons.length === 0, reasons };
  };

  const snapshot = () => {
    const elapsed = now() - start;
    const state = check();
    return {
      used: { ...used },
      remaining: {
        tokens: maxTokens - used.tokens,
        costUsd: maxCostUsd - used.costUsd,
        toolCalls: maxToolCalls - used.toolCalls,
        timeMs: deadlineMs - elapsed,
      },
      ok: state.ok,
      reasons: state.reasons,
    };
  };

  return {
    charge(usage = {}) {
      used.tokens += nonNeg(usage.tokens);
      used.costUsd += nonNeg(usage.costUsd);
      used.toolCalls += nonNeg(usage.toolCalls);
      return snapshot();
    },
    check,
    snapshot,
  };
}

// @tests
function makeClock() {
  let t = 1000;
  return { now: () => t, advance: (ms) => { t += ms; } };
}

await check('初始状态在预算内', () => {
  const clock = makeClock();
  const g = createBudgetGuard({ maxTokens: 1000, maxCostUsd: 1, maxToolCalls: 5, deadlineMs: 60_000, now: clock.now });
  const s = g.snapshot();
  assertEqual(s.ok, true);
  assertEqual(s.reasons.length, 0);
  assertEqual(s.remaining.tokens, 1000);
  assertEqual(s.remaining.timeMs, 60_000);
});

await check('累加用量并返回最新快照', () => {
  const clock = makeClock();
  const g = createBudgetGuard({ maxTokens: 1000, maxCostUsd: 1, maxToolCalls: 5, deadlineMs: 60_000, now: clock.now });
  g.charge({ tokens: 300, costUsd: 0.2, toolCalls: 1 });
  const s = g.charge({ tokens: 200, costUsd: 0.3, toolCalls: 2 });
  assertEqual(s.used.tokens, 500);
  assertEqual(s.used.costUsd, 0.5);
  assertEqual(s.used.toolCalls, 3);
  assertEqual(s.remaining.tokens, 500);
  assertEqual(s.ok, true);
});

await check('超过上限才触发（等于算通过）', () => {
  const g = createBudgetGuard({ maxTokens: 100, maxCostUsd: 1, maxToolCalls: 2, deadlineMs: 1000, now: () => 0 });
  assertEqual(g.charge({ tokens: 100, toolCalls: 2, costUsd: 1 }).ok, true);
  const s = g.charge({ tokens: 1 });
  assertEqual(s.ok, false);
  assertEqual(s.reasons.join(','), 'tokens_exceeded');
});

await check('多个超限原因按固定顺序返回', () => {
  const clock = makeClock();
  const g = createBudgetGuard({ maxTokens: 10, maxCostUsd: 0.1, maxToolCalls: 1, deadlineMs: 100, now: clock.now });
  clock.advance(100);
  const s = g.charge({ tokens: 20, costUsd: 0.5, toolCalls: 2 });
  assertEqual(s.reasons.join(','), 'tokens_exceeded,cost_exceeded,tool_calls_exceeded,deadline_exceeded');
  assertEqual(s.remaining.tokens, -10);
});

await check('截止时间到达即超时', () => {
  const clock = makeClock();
  const g = createBudgetGuard({ maxTokens: 100, maxCostUsd: 1, maxToolCalls: 5, deadlineMs: 1000, now: clock.now });
  clock.advance(999);
  assertEqual(g.check().ok, true);
  clock.advance(1);
  assertEqual(g.check().reasons.join(','), 'deadline_exceeded');
  assertEqual(g.snapshot().remaining.timeMs, 0);
});

await check('负数与非法用量按 0 处理', () => {
  const g = createBudgetGuard({ maxTokens: 100, maxCostUsd: 1, maxToolCalls: 5, deadlineMs: 1000, now: () => 0 });
  const s = g.charge({ tokens: -50, costUsd: NaN, toolCalls: -1 });
  assertEqual(s.used.tokens, 0);
  assertEqual(s.used.costUsd, 0);
  assertEqual(s.used.toolCalls, 0);
});
