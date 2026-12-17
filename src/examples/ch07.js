function createExecutor(execute) {
  const store = new Map();
  return function run(key, payload) {
    if (!store.has(key)) {
      const promise = Promise.resolve()
        .then(() => execute(payload))
        .catch((err) => {
          store.delete(key);
          throw err;
        });
      store.set(key, promise);
    }
    return store.get(key);
  };
}

function clip(text, maxChars, headRatio = 0.6) {
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  const head = Math.floor(maxChars * headRatio);
  const tail = maxChars - head;
  const removed = chars.length - head - tail;
  const tailText = tail > 0 ? chars.slice(-tail).join('') : '';
  return `${chars.slice(0, head).join('')}\n…[截断 ${removed} 字符]…\n${tailText}`;
}

async function main() {
  let calls = 0;
  const run = createExecutor(async (payload) => {
    calls += 1;
    const id = `R-${calls}`;
    await new Promise((r) => setTimeout(r, 20));
    return { id, amount: payload.amount };
  });
  const [a, b] = await Promise.all([run('k1', { amount: 59 }), run('k1', { amount: 59 })]);
  console.log(`same key: ${a.id} ${b.id} | executed=${calls}`);
  const c = await run('k2', { amount: 10 });
  console.log(`new key: ${c.id} | executed=${calls}`);
  const text = '头'.repeat(6) + '中'.repeat(20) + '尾'.repeat(6);
  console.log('clip:', clip(text, 16, 0.5).replace(/\n/g, ' / '));
}

main();
