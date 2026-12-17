const POLICY = [
  { tool: 'read_file', pattern: 'src/**', effect: 'allow' },
  { tool: 'read_file', pattern: '**/.env', effect: 'deny' },
  { tool: 'write_file', pattern: 'src/**', effect: 'ask' },
  { tool: 'write_file', pattern: '**/*.lock', effect: 'deny' },
  { tool: '*', pattern: 'secrets/**', effect: 'deny' },
  { tool: 'run_tests', effect: 'allow' },
];

function normalizePath(path) {
  const out = [];
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

function globToRegExp(pattern) {
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const segs = normalizePath(pattern).split('/');
  let src = '';
  segs.forEach((seg, i) => {
    const last = i === segs.length - 1;
    if (seg === '**') src += last ? '.*' : '(?:.*/)?';
    else {
      src += seg.split('*').map(escape).join('[^/]*');
      if (!last) src += '/';
    }
  });
  return new RegExp('^' + src + '$');
}

function authorize(call, policy) {
  const hasPath = typeof call.args?.path === 'string';
  const path = hasPath ? normalizePath(call.args.path) : null;
  const hits = new Set();
  for (const rule of policy) {
    if (rule.tool !== '*' && rule.tool !== call.tool) continue;
    if (rule.pattern != null && (!hasPath || !globToRegExp(rule.pattern).test(path))) continue;
    hits.add(rule.effect);
  }
  if (hits.has('deny')) return 'deny';
  if (hits.has('ask')) return 'ask';
  if (hits.has('allow')) return 'allow';
  return 'deny';
}

for (const [tool, path] of [
  ['read_file', 'src/../.env'],
  ['read_file', 'src/app.js'],
  ['write_file', 'src/yarn.lock'],
  ['write_file', 'src/app.js'],
  ['run_tests', null],
  ['delete_repo', 'src/app.js'],
]) {
  const call = { tool, args: path === null ? {} : { path } };
  console.log(`${tool} ${path ?? ''} -> ${authorize(call, POLICY)}`);
}
