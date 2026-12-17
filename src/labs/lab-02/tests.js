await check('解析纯 JSON 决策', () => {
  const d = parseDecision('{"action":"lookup_order","args":{"id":"A-1042"}}');
  assertEqual(d.action, 'lookup_order');
  assertEqual(d.args.id, 'A-1042');
});

await check('剥离 Markdown 代码围栏', () => {
  const raw = '```json\n{"action":"refund","args":{"orderId":"A-1042","amount":59}}\n```';
  const d = parseDecision(raw);
  assertEqual(d.action, 'refund');
  assertEqual(d.args.amount, 59);
});

await check('非法 JSON 转人工', () => {
  const d = parseDecision('我觉得可以退款，你先处理吧');
  assertEqual(d.action, 'escalate');
  assert(typeof d.reason === 'string' && d.reason.length > 0, '应给出升级原因');
});

await check('拒绝白名单之外的动作', () => {
  const d = parseDecision('{"action":"delete_database","args":{}}');
  assertEqual(d.action, 'escalate');
  assert(typeof d.reason === 'string' && d.reason.length > 0, '应给出升级原因');
});

await check('args 缺失时补为空对象', () => {
  const d = parseDecision('{"action":"escalate"}');
  assertEqual(d.action, 'escalate');
  assertEqual(JSON.stringify(d.args), '{}');
});

await check('拒绝非对象的 args', () => {
  const d = parseDecision('{"action":"refund","args":[1,2]}');
  assertEqual(d.action, 'escalate');
  const d2 = parseDecision('{"action":"refund","args":null}');
  assertEqual(d2.action, 'escalate');
});
