const tools = {
  lookup_order: () => ({ status: 'delivered' }),
  check_policy: ({ days }) => ({ eligible: days <= 7 }),
};
const script = [
  { call: 'lookup_order', args: { id: 'A-1042' } },
  { call: 'check_policy', args: { days: 3 } },
  { say: '符合 7 天无理由退货' },
];

function runAgent() {
  const seen = new Set();
  const trace = [];
  for (let i = 0; i < script.length; i += 1) {
    const turn = i + 1;
    const step = script[i];
    if (!step.call) {
      trace.push(`turn ${turn} final -> ${step.say}`);
      return { trace, stopped: 'final' };
    }
    const sig = `${step.call}:${JSON.stringify(step.args)}`;
    if (seen.has(sig)) {
      trace.push(`turn ${turn} stuck -> ${step.call}`);
      return { trace, stopped: 'stuck' };
    }
    seen.add(sig);
    const obs = tools[step.call](step.args);
    const detail = Object.entries(obs).map(([k, v]) => `${k}=${v}`).join(' ');
    trace.push(`turn ${turn} ${step.call} -> ${detail}`);
  }
  return { trace, stopped: 'max_turns' };
}

const { trace, stopped } = runAgent();
console.log(trace.join('\n'));
console.log(`stopped=${stopped}`);
