// @starter
// 并发限流调度器：以最多 limit 个并发执行 worker，结果按输入顺序返回。
// mapWithConcurrency(items, limit, worker)
// - items：任意数组；worker(item, index) 可返回 Promise 或普通值
// - limit < 1 时抛出 Error('limit 必须 >= 1')；limit > items.length 时等价于全部并发
// - 任意 worker 失败时整体 reject（fail-fast），且失败后不再启动新任务
// - 空数组返回 []
function mapWithConcurrency(items, limit, worker) {
  // TODO
  return Promise.resolve([]);
}

// @solution
async function mapWithConcurrency(items, limit, worker) {
  if (!Number.isFinite(limit) || limit < 1) throw new Error('limit 必须 >= 1');
  const list = items ?? [];
  if (list.length === 0) return [];

  const results = new Array(list.length);
  let next = 0;
  let failed = false;
  const width = Math.min(Math.floor(limit), list.length);

  async function lane() {
    while (!failed) {
      const index = next++;
      if (index >= list.length) return;
      try {
        results[index] = await worker(list[index], index);
      } catch (err) {
        failed = true;
        throw err;
      }
    }
  }

  await Promise.all(Array.from({ length: width }, () => lane()));
  return results;
}

// @tests
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

await check('结果顺序与输入一致（即使完成顺序不同）', async () => {
  const items = [40, 10, 30, 5, 20];
  const res = await mapWithConcurrency(items, 2, async (ms, i) => {
    await sleep(ms);
    return `item-${i}`;
  });
  assertEqual(res.join(','), 'item-0,item-1,item-2,item-3,item-4');
});

await check('并发数不超过 limit', async () => {
  let active = 0;
  let peak = 0;
  const res = await mapWithConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (x) => {
    active += 1;
    peak = Math.max(peak, active);
    await sleep(15);
    active -= 1;
    return x * 10;
  });
  assertEqual(res.length, 7);
  assertEqual(res[6], 70);
  assert(peak <= 3, '峰值并发不应超过 3，实际 ' + peak);
  assert(peak >= 2, '应真正并发执行');
});

await check('limit = 1 时串行执行', async () => {
  const order = [];
  await mapWithConcurrency([1, 2, 3], 1, async (x) => {
    order.push('start-' + x);
    await sleep(5);
    order.push('end-' + x);
  });
  assertEqual(order.join(','), 'start-1,end-1,start-2,end-2,start-3,end-3');
});

await check('worker 失败时整体 reject，并停止启动新任务', async () => {
  let started = 0;
  let err = null;
  try {
    await mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (x) => {
      started += 1;
      if (x === 2) {
        await sleep(5);
        throw new Error('任务 2 失败');
      }
      await sleep(25);
      return x;
    });
  } catch (e) {
    err = e;
  }
  assert(err && err.message === '任务 2 失败', '应向上抛出原始错误');
  await sleep(40);
  assert(started <= 4, '失败后不应继续启动全部任务，实际启动 ' + started);
});

await check('边界：空数组、超长 limit、非法 limit', async () => {
  assertEqual((await mapWithConcurrency([], 3, async (x) => x)).length, 0);
  const all = await mapWithConcurrency([1, 2], 10, async (x) => x + 1);
  assertEqual(all.join(','), '2,3');
  let err = null;
  try {
    await mapWithConcurrency([1], 0, async (x) => x);
  } catch (e) {
    err = e;
  }
  assert(err && err.message.includes('limit'), 'limit < 1 应抛错');
});
