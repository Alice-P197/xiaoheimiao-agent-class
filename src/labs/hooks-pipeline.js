// @starter
// Hooks 管线（PreToolUse）：按顺序执行钩子，合并裁决与参数修改，错误时 fail-closed。
// runPreToolHooks(hooks, context)
// hooks: { PreToolUse?: Array<(ctx) => result | undefined | Promise<result> > }
// context: { tool, args, callId? }
// 每个钩子收到 { tool, args, callId, index }，可返回：
//   undefined / {}                    → 不改变任何东西（allow）
//   { decision: 'allow' | 'ask' | 'deny', reason?, args? }
// 规则：
// 1. 依次 await 每个钩子；audit 记录每个钩子的 { index, decision, reason? }
// 2. 返回的 args 会替换后续钩子看到的 args（同一次运行内）
// 3. 最终裁决优先级 deny > ask > allow（普通返回或 undefined 记为 allow）
// 4. 任一钩子返回 deny：立即停止后续钩子，最终 decision 为 deny
// 5. 任一钩子抛错：按 deny 处理，reason = 'hook_error: ' + err.message，立即停止
// 6. 返回 { decision, reason, args, audit }；无钩子时 decision 'allow'，args 为原始 args 的浅拷贝
// 不修改 context.args 与 hooks 数组。
async function runPreToolHooks(hooks, context) {
  // TODO
  return { decision: 'deny', reason: '尚未实现', args: {}, audit: [] };
}

// @solution
async function runPreToolHooks(hooks, context = {}) {
  const list = (hooks && hooks.PreToolUse) || [];
  const tool = context.tool;
  const callId = context.callId;
  let args = { ...(context.args ?? {}) };
  const audit = [];
  let decision = 'allow';
  let reason = '';

  for (let index = 0; index < list.length; index++) {
    let result;
    try {
      result = await list[index]({ tool, args: { ...args }, callId, index });
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      audit.push({ index, decision: 'deny', reason: 'hook_error: ' + message });
      return { decision: 'deny', reason: 'hook_error: ' + message, args, audit };
    }
    const res = result || {};
    const d = res.decision || 'allow';
    if (res.args && typeof res.args === 'object') args = { ...res.args };
    const entry = { index, decision: d };
    if (res.reason) entry.reason = res.reason;
    audit.push(entry);

    if (d === 'deny') {
      return { decision: 'deny', reason: res.reason || 'denied by hook ' + index, args, audit };
    }
    if (d === 'ask') {
      decision = 'ask';
      reason = res.reason || reason;
    }
  }
  return { decision, reason, args, audit };
}

// @tests
await check('没有钩子时默认放行', async () => {
  const ctx = { tool: 'read_file', args: { path: 'src/a.js' } };
  const r = await runPreToolHooks({}, ctx);
  assertEqual(r.decision, 'allow');
  assertEqual(r.args.path, 'src/a.js');
  assert(r.args !== ctx.args, '应返回 args 的浅拷贝');
  assertEqual(r.audit.length, 0);
});

await check('所有钩子放行，并记录审计轨迹', async () => {
  const r = await runPreToolHooks(
    { PreToolUse: [() => ({ decision: 'allow' }), () => undefined] },
    { tool: 'read_file', args: { path: 'README.md' } }
  );
  assertEqual(r.decision, 'allow');
  assertEqual(r.audit.length, 2);
  assertEqual(r.audit[0].decision, 'allow');
});

await check('deny 立即短路后续钩子', async () => {
  let laterCalled = false;
  const r = await runPreToolHooks(
    {
      PreToolUse: [
        () => ({ decision: 'ask', reason: '需要确认' }),
        () => ({ decision: 'deny', reason: '禁止访问密钥' }),
        () => {
          laterCalled = true;
          return { decision: 'allow' };
        },
      ],
    },
    { tool: 'read_file', args: { path: '.env' } }
  );
  assertEqual(r.decision, 'deny');
  assertEqual(r.reason, '禁止访问密钥');
  assertEqual(laterCalled, false);
  assertEqual(r.audit.length, 2);
});

await check('ask 优先于 allow，但 deny 优先于 ask', async () => {
  const asked = await runPreToolHooks(
    { PreToolUse: [() => ({ decision: 'allow' }), () => ({ decision: 'ask', reason: '写操作' }), () => ({ decision: 'allow' })] },
    { tool: 'write_file', args: {} }
  );
  assertEqual(asked.decision, 'ask');
  assertEqual(asked.reason, '写操作');
});

await check('钩子可以改写 args 供后续钩子与调用方使用', async () => {
  const seen = [];
  const r = await runPreToolHooks(
    {
      PreToolUse: [
        ({ args }) => {
          seen.push(args.cmd);
          return { args: { ...args, cmd: 'npm test -- --runInBand' } };
        },
        ({ args }) => {
          seen.push(args.cmd);
          return { decision: 'allow' };
        },
      ],
    },
    { tool: 'run_command', args: { cmd: 'npm test' } }
  );
  assertEqual(seen.join('|'), 'npm test|npm test -- --runInBand');
  assertEqual(r.args.cmd, 'npm test -- --runInBand');
  assertEqual(r.decision, 'allow');
});

await check('钩子抛错时 fail-closed 为 deny', async () => {
  let later = false;
  const r = await runPreToolHooks(
    {
      PreToolUse: [
        () => {
          throw new Error('策略服务不可用');
        },
        () => {
          later = true;
          return { decision: 'allow' };
        },
      ],
    },
    { tool: 'run_command', args: { cmd: 'rm -rf /' } }
  );
  assertEqual(r.decision, 'deny');
  assertEqual(r.reason, 'hook_error: 策略服务不可用');
  assertEqual(later, false);
  assertEqual(r.audit[0].decision, 'deny');
});
