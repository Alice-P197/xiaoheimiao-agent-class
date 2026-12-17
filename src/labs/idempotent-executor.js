// @starter
// 幂等执行器：同一个 key 的副作用操作只真正执行一次，成功结果被缓存。
// createIdempotentExecutor(execute) 返回 async function run(key, payload)
// 规则：
// 1. key 对应首次成功的结果被缓存，后续相同 key 直接返回缓存，不再调用 execute
// 2. 同一 key 的并发调用共享同一个进行中的 Promise（execute 只被调用一次）
// 3. execute 抛错/拒绝时，不缓存失败，并把异常原样抛出；之后同一 key 可以重试
// 4. 不同 key 互相独立
// execute 接收 payload，返回 Promise 或普通值。
function createIdempotentExecutor(execute) {
  // TODO
  return async function run(key, payload) {
    return execute(payload);
  };
}

// @solution
function createIdempotentExecutor(execute) {
  const store = new Map(); // key -> Promise<result>
  return function run(key, payload) {
    if (store.has(key)) return store.get(key);
    const promise = Promise.resolve()
      .then(() => execute(payload))
      .catch((err) => {
        store.delete(key);
        throw err;
      });
    store.set(key, promise);
    return promise;
  };
}

// @tests
await check('相同 key 只执行一次并返回缓存结果', async () => {
  let calls = 0;
  const run = createIdempotentExecutor(async (payload) => {
    calls += 1;
    return { id: 'R-' + calls, amount: payload.amount };
  });
  const a = await run('order-1', { amount: 59 });
  const b = await run('order-1', { amount: 999 });
  assertEqual(calls, 1);
  assertEqual(a.id, b.id);
  assertEqual(b.amount, 59);
});

await check('不同 key 独立执行', async () => {
  let calls = 0;
  const run = createIdempotentExecutor(async (p) => {
    calls += 1;
    return p.n * 2;
  });
  assertEqual(await run('a', { n: 2 }), 4);
  assertEqual(await run('b', { n: 3 }), 6);
  assertEqual(calls, 2);
});

await check('并发相同 key 共享同一个执行', async () => {
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const run = createIdempotentExecutor(async () => {
    calls += 1;
    await gate;
    return 'done';
  });
  const p1 = run('k', {});
  const p2 = run('k', {});
  const p3 = run('k', {});
  release();
  const results = await Promise.all([p1, p2, p3]);
  assertEqual(calls, 1);
  assert(results.every((r) => r === 'done'), '所有并发调用应得到同一结果');
});

await check('失败不被缓存，可以重试', async () => {
  let calls = 0;
  const run = createIdempotentExecutor(async (payload) => {
    calls += 1;
    if (calls === 1) throw new Error('下游超时');
    return 'ok:' + payload;
  });
  let err = null;
  try {
    await run('k', 'x');
  } catch (e) {
    err = e;
  }
  assert(err && err.message === '下游超时', '首次应抛出原始错误');
  const ok = await run('k', 'x');
  assertEqual(ok, 'ok:x');
  assertEqual(calls, 2);
  const cached = await run('k', 'y');
  assertEqual(cached, 'ok:x');
  assertEqual(calls, 2);
});

await check('同步抛错也会被隔离且可重试', async () => {
  let calls = 0;
  const run = createIdempotentExecutor((p) => {
    calls += 1;
    if (calls === 1) throw new Error('sync boom');
    return p;
  });
  let failed = false;
  try {
    await run('s', 1);
  } catch (e) {
    failed = e.message === 'sync boom';
  }
  assert(failed, '应抛出同步错误');
  assertEqual(await run('s', 1), 1);
  assertEqual(calls, 2);
});
