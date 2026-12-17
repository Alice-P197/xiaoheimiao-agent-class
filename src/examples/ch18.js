const SET_KEYS = new Set(['allow', 'ask', 'deny', 'writableRoots', 'PreToolUse', 'PostToolUse']);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function mergeObjects(base, next) {
  const out = { ...base };
  for (const [key, value] of Object.entries(next)) {
    if (value === undefined) continue;
    out[key] = key in out ? mergeValue(key, out[key], value) : mergeValue(key, undefined, value);
  }
  return out;
}

function mergeValue(key, base, next) {
  if (isObj(base) && isObj(next)) return mergeObjects(base, next);
  if (Array.isArray(base) && Array.isArray(next)) {
    return SET_KEYS.has(key) ? [...new Set([...base, ...next])] : [...next];
  }
  if (Array.isArray(next)) return [...next];
  if (isObj(next)) return mergeObjects({}, next);
  return next;
}

function mergeConfig(layers) {
  let result = {};
  for (const layer of layers) {
    if (isObj(layer)) result = mergeObjects(result, layer);
  }
  if (isObj(result.permissions)) {
    const p = { ...result.permissions };
    const deny = new Set(p.deny ?? []);
    if (Array.isArray(p.allow)) p.allow = p.allow.filter((r) => !deny.has(r));
    if (Array.isArray(p.ask)) p.ask = p.ask.filter((r) => !deny.has(r));
    result = { ...result, permissions: p };
  }
  return result;
}

const merged = mergeConfig([
  { model: 'auto', permissions: { allow: ['read_file', 'run_tests'], ask: ['write_file', 'run_command'], deny: ['secrets/**'] } },
  { permissions: { deny: ['**/.env'] } },
  { model: 'pro', permissions: { deny: ['run_command'] } },
]);
const p = merged.permissions;
console.log('allow:', p.allow.join(','));
console.log('ask:', p.ask.join(','));
console.log('deny:', p.deny.join(','));
console.log('model:', merged.model);
