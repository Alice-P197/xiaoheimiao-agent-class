// @starter
// 录制与回放：把模型/工具调用录成 cassette，离线评测时按相同参数回放，不访问真实服务。
// createRecorder() 返回 { record(name, args, fn), cassette() }
//   - record 执行 fn(args)，把结果或异常记录到 entries：{ key, name, args, result?, error? }
//   - key = name + '::' + stableStringify(args)，stableStringify：对象键按字典序递归排序，数组保持顺序
//   - fn 抛错时记录 { key, name, args, error: err.message } 并把原异常抛出（不记录 result）
//   - cassette() 返回 { version: 1, entries: 深拷贝数组 }
// createReplay(cassette) 返回 { call(name, args) }
//   - 按 key 查找条目（同名同参数重复调用可重复回放）；没有条目 → throw Error('回放缺失: ' + key)
//   - 有 error → 返回被拒绝的 Promise（Error(error)）；否则返回 result
// 注意：args 可能含嵌套对象，键顺序不同也要生成同一个 key。
function stableStringify(value) {
  // TODO
  return JSON.stringify(value);
}

function createRecorder() {
  const entries = [];
  return {
    async record(name, args, fn) {
      // TODO
      return fn(args);
    },
    cassette() {
      return { version: 1, entries: [] };
    },
  };
}

function createReplay(cassette) {
  return {
    async call(name, args) {
      // TODO
      throw new Error('回放缺失: ' + name);
    },
  };
}

// @solution
function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
}

function createRecorder() {
  const entries = [];
  return {
    async record(name, args, fn) {
      const key = name + '::' + stableStringify(args ?? {});
      try {
        const result = await fn(args);
        entries.push({ key, name, args, result });
        return result;
      } catch (err) {
        entries.push({ key, name, args, error: err && err.message ? err.message : String(err) });
        throw err;
      }
    },
    cassette() {
      return { version: 1, entries: entries.map((e) => JSON.parse(JSON.stringify(e))) };
    },
  };
}

function createReplay(cassette) {
  const map = new Map((cassette?.entries ?? []).map((e) => [e.key, e]));
  return {
    async call(name, args) {
      const key = name + '::' + stableStringify(args ?? {});
      const entry = map.get(key);
      if (!entry) throw new Error('回放缺失: ' + key);
      if (entry.error != null) throw new Error(entry.error);
      return JSON.parse(JSON.stringify(entry.result));
    },
  };
}

// @tests
await check('stableStringify 对对象键排序，数组保持顺序', () => {
  assertEqual(stableStringify({ b: 1, a: { d: 2, c: [3, { z: 1, y: 2 }] } }), '{"a":{"c":[3,{"y":2,"z":1}],"d":2},"b":1}');
  assertEqual(stableStringify([2, 1]), '[2,1]');
});

await check('录制成功调用与失败调用', async () => {
  const rec = createRecorder();
  const r1 = await rec.record('llm.chat', { model: 'm', messages: [{ role: 'user', content: 'hi' }] }, async () => ({ content: 'hello' }));
  assertEqual(r1.content, 'hello');
  let err = null;
  try {
    await rec.record('tool.pay', { id: 'A-1' }, async () => {
      throw new Error('余额不足');
    });
  } catch (e) {
    err = e;
  }
  assert(err && err.message === '余额不足', '录制时应把原异常抛出');
  const tape = rec.cassette();
  assertEqual(tape.version, 1);
  assertEqual(tape.entries.length, 2);
  assert(tape.entries[0].key.startsWith('llm.chat::'), 'key 应带调用名');
  assertEqual(tape.entries[0].result.content, 'hello');
  assertEqual(tape.entries[1].error, '余额不足');
  assert(!('result' in tape.entries[1]), '失败条目不应有 result');
});

await check('回放不执行真实函数并按稳定 key 命中', async () => {
  const rec = createRecorder();
  await rec.record('lookup', { id: 'A-1', opts: { b: 2, a: 1 } }, async () => ({ status: 'paid' }));
  const replay = createReplay(rec.cassette());
  const out = await replay.call('lookup', { opts: { a: 1, b: 2 }, id: 'A-1' });
  assertEqual(out.status, 'paid');
});

await check('缺失条目时抛出回放缺失', async () => {
  const replay = createReplay({ version: 1, entries: [] });
  let err = null;
  try {
    await replay.call('llm.chat', { x: 1 });
  } catch (e) {
    err = e;
  }
  assert(err && err.message.includes('回放缺失'), '应抛回放缺失');
  assert(err.message.includes('llm.chat'), '错误应包含调用名');
});

await check('回放失败条目时抛出原始错误信息', async () => {
  const rec = createRecorder();
  try {
    await rec.record('tool.pay', { id: 'A-1' }, async () => {
      throw new Error('余额不足');
    });
  } catch (e) {
    void e;
  }
  const replay = createReplay(rec.cassette());
  let err = null;
  try {
    await replay.call('tool.pay', { id: 'A-1' });
  } catch (e) {
    err = e;
  }
  assert(err && err.message === '余额不足', '应重放原始错误');
});

await check('cassette 返回深拷贝，修改不影响录制器', async () => {
  const rec = createRecorder();
  await rec.record('calc', { n: 2 }, async () => ({ value: 4 }));
  const tape = rec.cassette();
  tape.entries[0].result.value = 999;
  assertEqual(rec.cassette().entries[0].result.value, 4);
  const replay = createReplay(rec.cassette());
  const out = await replay.call('calc', { n: 2 });
  out.value = 123;
  assertEqual((await replay.call('calc', { n: 2 })).value, 4);
});
