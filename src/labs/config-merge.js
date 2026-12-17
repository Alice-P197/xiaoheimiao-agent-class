// @starter
// 分层配置合并器（低优先级 → 高优先级）：
// mergeConfig(layers) → 新配置对象
// layers: [global, project, session, cli]（任意数量，后者覆盖前者）
// 规则：
// 1. 普通对象递归深合并；undefined 值忽略；不修改任何入参
// 2. 以下“集合型”键的数组值取并集（保留首次出现顺序、去重）：allow、ask、deny、writableRoots、PreToolUse、PostToolUse
//    其余数组（如 args、models）由高优先级整体替换
// 3. 合并结束后，若结果中存在 permissions 对象：
//    deny 中的规则从 allow 与 ask 中移除（deny 优先）
// 4. 标量直接由高优先级覆盖
// 5. 空输入或全部为 undefined → {}；非法（非对象）层被忽略
function mergeConfig(layers) {
  // TODO
  return {};
}

// @solution
function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
const SET_KEYS = new Set(['allow', 'ask', 'deny', 'writableRoots', 'PreToolUse', 'PostToolUse']);

function mergeValue(key, base, next) {
  if (next === undefined) return base;
  if (isPlainObject(base) && isPlainObject(next)) return mergeObjects(base, next);
  if (Array.isArray(base) && Array.isArray(next)) {
    if (SET_KEYS.has(key)) return [...new Set([...base, ...next])];
    return [...next];
  }
  if (Array.isArray(next)) return [...next];
  if (isPlainObject(next)) return mergeObjects({}, next);
  return next;
}

function mergeObjects(base, next) {
  const out = isPlainObject(base) ? { ...base } : {};
  for (const key of Object.keys(next)) {
    if (next[key] === undefined) continue;
    out[key] = key in out ? mergeValue(key, out[key], next[key]) : mergeValue(key, undefined, next[key]);
  }
  return out;
}

function mergeConfig(layers) {
  let result = {};
  for (const layer of layers ?? []) {
    if (!isPlainObject(layer)) continue;
    result = mergeObjects(result, layer);
  }
  if (isPlainObject(result.permissions)) {
    const p = { ...result.permissions };
    const deny = new Set(Array.isArray(p.deny) ? p.deny : []);
    if (Array.isArray(p.allow)) p.allow = p.allow.filter((r) => !deny.has(r));
    if (Array.isArray(p.ask)) p.ask = p.ask.filter((r) => !deny.has(r));
    result = { ...result, permissions: p };
  }
  return result;
}

// @tests
await check('深合并对象，高优先级覆盖标量，不修改入参', () => {
  const layers = [
    { model: 'small', sandbox: { mode: 'read-only', timeoutMs: 1000 }, features: { web: false, memory: true } },
    { model: 'large', sandbox: { mode: 'workspace-write' }, features: { web: true } },
  ];
  const snapshot = JSON.stringify(layers);
  const r = mergeConfig(layers);
  assertEqual(r.model, 'large');
  assertEqual(r.sandbox.mode, 'workspace-write');
  assertEqual(r.sandbox.timeoutMs, 1000);
  assertEqual(r.features.web, true);
  assertEqual(r.features.memory, true);
  assertEqual(JSON.stringify(layers), snapshot);
});

await check('权限类数组取并集去重并保留顺序', () => {
  const r = mergeConfig([
    { permissions: { allow: ['read_file', 'run_tests'], deny: ['secrets/**'] } },
    { permissions: { allow: ['run_tests', 'write_file'], ask: ['write_file'], deny: ['**/.env'] } },
  ]);
  assertEqual(r.permissions.allow.join(','), 'read_file,run_tests,write_file');
  assertEqual(r.permissions.ask.join(','), 'write_file');
  assertEqual(r.permissions.deny.join(','), 'secrets/**,**/.env');
});

await check('deny 优先：从 allow 与 ask 中移除', () => {
  const r = mergeConfig([
    { permissions: { allow: ['write_file', 'read_file'], ask: ['run_command'], deny: [] } },
    { permissions: { deny: ['write_file', 'run_command'] } },
  ]);
  assertEqual(r.permissions.deny.join(','), 'write_file,run_command');
  assertEqual(r.permissions.allow.join(','), 'read_file');
  assertEqual(r.permissions.ask.length, 0);
});

await check('普通数组由高优先级整体替换，undefined 被忽略', () => {
  const r = mergeConfig([
    { args: ['--a', '--b'], hooks: { PreToolUse: ['audit'] } },
    { args: ['--c'], model: undefined, hooks: { PreToolUse: ['guard', 'audit'] } },
  ]);
  assertEqual(r.args.join(','), '--c');
  assert(!('model' in r), 'undefined 不应写入结果');
  assertEqual(r.hooks.PreToolUse.join(','), 'audit,guard');
});

await check('空输入、非法层与嵌套覆盖', () => {
  assertEqual(JSON.stringify(mergeConfig([])), '{}');
  assertEqual(JSON.stringify(mergeConfig([null, undefined, 'x', { a: 1 }])), '{"a":1}');
  const r = mergeConfig([{ a: { b: 1, c: 2 } }, { a: 5 }, { a: { d: 4 } }]);
  assertEqual(JSON.stringify(r.a), '{"d":4}');
});
