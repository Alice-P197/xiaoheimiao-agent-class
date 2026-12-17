function validate(args, schema) {
  for (const key of schema.required ?? []) {
    if (args[key] === undefined || args[key] === null) return `缺少 ${key}`;
  }
  if ('amount' in args && typeof args.amount !== 'number') return 'amount 应为 number';
  return null;
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const handlers = {
  lookup_order: async () => {
    await delay(20);
    return { status: 'delivered', days: 3 };
  },
  check_policy: async ({ days }) => {
    await delay(10);
    return { eligible: days <= 7 };
  },
};
const schemas = {
  lookup_order: { required: ['id'] },
  check_policy: { required: ['days'] },
};

async function run(call) {
  const schema = schemas[call.name];
  if (!schema) return `未知工具: ${call.name}`;
  const problem = validate(call.args, schema);
  if (problem) return `参数校验失败: ${problem}`;
  return handlers[call.name](call.args);
}

async function main() {
  const calls = [
    { id: 'c1', name: 'lookup_order', args: { id: 'A-1042' } },
    { id: 'c2', name: 'check_policy', args: { days: 3 } },
  ];
  const [order, policy] = await Promise.all(calls.map(run));
  console.log(`results: lookup_order=${order.status} | check_policy eligible=${policy.eligible}`);
  console.log('invalid:', validate({}, schemas.check_policy).replace(/^/, '参数校验失败: '));
  console.log('unknown:', await run({ name: 'ghost', args: {} }));
}

main();
