// @starter
// 事件总线：Harness 用它驱动 Turn 事件、审计与 UI 更新。
// createEventBus({ onError } = {}) 返回 { on(type, handler), once(type, handler), emit(type, payload) }
// 规则：
// - on 返回取消订阅函数；handler 以 (payload, type) 调用；按注册顺序执行
// - 通配符 '*' 的 handler 接收所有事件
// - once 在触发前先移除自身，只执行一次（即使 handler 抛错也不再触发）
// - emit 是 async：按注册顺序依次 await 每个 handler
// - 单个 handler 同步抛错或返回 rejected Promise 不影响后续 handler；
//   错误被捕获并以 { handler, error } 传给 onError（若提供），不向外抛出
// - emit 返回 { invoked, failed }：实际调用的 handler 数量与失败数量
function createEventBus({ onError } = {}) {
  // TODO
  return {
    on: () => () => {},
    once: () => () => {},
    emit: async () => ({ invoked: 0, failed: 0 }),
  };
}

// @solution
function createEventBus({ onError } = {}) {
  const listeners = new Map(); // type -> [{ handler, once }]
  const add = (type, handler, once) => {
    if (!listeners.has(type)) listeners.set(type, []);
    const record = { handler, once };
    listeners.get(type).push(record);
    return () => {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(record);
      if (idx >= 0) list.splice(idx, 1);
    };
  };
  return {
    on(type, handler) {
      return add(type, handler, false);
    },
    once(type, handler) {
      return add(type, handler, true);
    },
    async emit(type, payload) {
      const direct = [...(listeners.get(type) ?? [])];
      const wildcard = type === '*' ? [] : [...(listeners.get('*') ?? [])];
      const queue = [...direct, ...wildcard];
      // 先把 once 的移除，避免执行过程中重复触发
      for (const rec of queue) {
        if (rec.once) {
          const list = listeners.get(rec.once === true ? type : '*') ?? [];
          const source = direct.includes(rec) ? type : '*';
          const idx = (listeners.get(source) ?? []).indexOf(rec);
          if (idx >= 0) listeners.get(source).splice(idx, 1);
          void list;
        }
      }
      let invoked = 0;
      let failed = 0;
      for (const rec of queue) {
        invoked += 1;
        try {
          await rec.handler(payload, type);
        } catch (error) {
          failed += 1;
          if (typeof onError === 'function') {
            try {
              onError({ handler: rec.handler, error, type });
            } catch (e) {
              // onError 自身异常不影响总线
            }
          }
        }
      }
      return { invoked, failed };
    },
  };
}

// @tests
await check('按注册顺序调用所有监听器并返回统计', async () => {
  const bus = createEventBus();
  const order = [];
  bus.on('delta', (p) => order.push('a:' + p));
  bus.on('delta', (p) => order.push('b:' + p));
  const res = await bus.emit('delta', 'x');
  assertEqual(order.join(','), 'a:x,b:x');
  assertEqual(res.invoked, 2);
  assertEqual(res.failed, 0);
});

await check('取消订阅后不再触发', async () => {
  const bus = createEventBus();
  let count = 0;
  const off = bus.on('tick', () => { count += 1; });
  await bus.emit('tick', 1);
  off();
  off(); // 重复取消安全
  await bus.emit('tick', 2);
  assertEqual(count, 1);
});

await check('once 只触发一次，抛错也不会再次触发', async () => {
  const bus = createEventBus();
  let count = 0;
  bus.once('tick', () => {
    count += 1;
    throw new Error('boom');
  });
  await bus.emit('tick', 1);
  await bus.emit('tick', 2);
  assertEqual(count, 1);
});

await check('单个监听器异常被隔离并上报 onError', async () => {
  const errors = [];
  const bus = createEventBus({ onError: (e) => errors.push(e.error.message) });
  const seen = [];
  bus.on('e', () => { throw new Error('sync fail'); });
  bus.on('e', async () => {
    await Promise.resolve();
    throw new Error('async fail');
  });
  bus.on('e', (p) => seen.push(p));
  const res = await bus.emit('e', 42);
  assertEqual(res.invoked, 3);
  assertEqual(res.failed, 2);
  assertEqual(errors.join(','), 'sync fail,async fail');
  assertEqual(seen.join(','), '42');
});

await check('通配符监听器接收事件类型并排在普通监听器之后', async () => {
  const bus = createEventBus();
  const log = [];
  bus.on('*', (payload, type) => log.push('*:' + type + ':' + payload));
  bus.on('delta', (payload) => log.push('delta:' + payload));
  await bus.emit('delta', 'hi');
  assertEqual(log.join('|'), 'delta:hi|*:delta:hi');
});

await check('异步监听器被串行等待', async () => {
  const bus = createEventBus();
  const order = [];
  bus.on('s', async () => {
    await new Promise((r) => setTimeout(r, 15));
    order.push('slow');
  });
  bus.on('s', () => order.push('fast'));
  await bus.emit('s', null);
  assertEqual(order.join(','), 'slow,fast');
});
