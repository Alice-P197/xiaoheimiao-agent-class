const script = [
  { call: 'lookup_order', args: { id: 'A-1042' } },
  { call: 'refund', args: { orderId: 'A-1042', amount: 59 } },
  { say: '订单已签收，退款需人工确认。' },
];
const policy = { lookup_order: 'allow', refund: 'ask' };
const approve = async (call) => call.name !== 'refund';

async function runKernel(task, tools, maxTurns = 4) {
  const messages = [{ role: 'user', content: task }];
  const trace = [];
  for (let turn = 1; turn <= maxTurns; turn += 1) {
    const step = script[turn - 1] ?? { say: '' };
    if (!step.call) {
      messages.push({ role: 'assistant', content: step.say });
      trace.push({ turn, type: 'assistant', content: step.say });
      return { status: 'final', answer: step.say, turns: turn, trace, messages };
    }
    const call = { id: `call_${turn}`, name: step.call, args: step.args };
    messages.push({ role: 'assistant', content: '', toolCalls: [call] });
    let decision = policy[call.name] ?? 'deny';
    if (decision === 'ask') decision = (await approve(call)) ? 'allow' : 'deny';
    let observation;
    if (decision === 'deny') observation = { ok: false, error: '权限拒绝' };
    else if (typeof tools[call.name] !== 'function') observation = { ok: false, error: `未知工具: ${call.name}` };
    else {
      try {
        observation = { ok: true, data: await tools[call.name](call.args) };
      } catch (err) {
        observation = { ok: false, error: err.message };
      }
    }
    trace.push({ turn, type: 'tool', name: call.name, decision, ok: observation.ok, observation });
    messages.push({ role: 'tool', name: call.name, content: JSON.stringify(observation) });
  }
  return { status: 'max_turns', answer: null, turns: maxTurns, trace, messages };
}

async function main() {
  const tools = {
    lookup_order: async ({ id }) => ({ id, status: 'delivered' }),
    refund: async () => ({ refunded: true }),
  };
  const result = await runKernel('订单 A-1042 能退款吗', tools);
  for (const event of result.trace) {
    if (event.type === 'tool') console.log(`tool ${event.name} -> decision=${event.decision} ok=${event.ok}`);
  }
  console.log(`status=${result.status} | turns=${result.turns} | answer=${result.answer}`);
}

main();
