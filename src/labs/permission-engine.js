// @starter
// 权限规则引擎：默认拒绝，显式放行，拒绝优先。
// policy: [{ tool: 'read_file' | '*', pattern?: 'src/**', effect: 'allow' | 'ask' | 'deny' }]
// 返回 'allow' | 'ask' | 'deny'

function normalizePath(path) {
  // TODO：把 \ 统一成 /，处理 . 与 ..，去掉多余斜杠
  // 例：'./src//a/../app.js' → 'src/app.js'；'src/../.env' → '.env'
  return String(path ?? '');
}

function globToRegExp(pattern) {
  // TODO：把路径通配转成正则（匹配 normalizePath 之后、不带开头斜杠的路径）
  //   *   匹配单层内的任意字符（不含 /）
  //   **  作为完整一段时匹配任意层（包括 0 层）
  // 例：'src/**' 匹配 'src/a.js' 与 'src/x/y.js'；'**/.env' 匹配 '.env' 与 'a/b/.env'
  return /^$/;
}

function authorize(call, policy) {
  // TODO 1：path = call.args?.path 存在时先 normalizePath
  // TODO 2：遍历规则：tool 相同或为 '*'；若规则带 pattern，则仅当存在 path 且匹配时生效
  // TODO 3：收集命中的 effect；优先级 deny > ask > allow
  // TODO 4：没有规则命中 → 'deny'（默认拒绝）
  return 'deny';
}

// @solution
// 权限规则引擎：默认拒绝，显式放行，拒绝优先。
function normalizePath(path) {
  const parts = String(path ?? '').replace(/\\/g, '/').split('/');
  const out = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

function globToRegExp(pattern) {
  const segments = normalizePath(pattern).split('/');
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let source = '';
  segments.forEach((segment, index) => {
    const last = index === segments.length - 1;
    if (segment === '**') {
      source += last ? '.*' : '(?:.*/)?';
    } else {
      source += segment.split('*').map(escape).join('[^/]*');
      if (!last) source += '/';
    }
  });
  return new RegExp('^' + source + '$');
}

function authorize(call, policy) {
  const args = (call && call.args) || {};
  const hasPath = typeof args.path === 'string';
  const path = hasPath ? normalizePath(args.path) : null;
  const hits = new Set();

  for (const rule of policy ?? []) {
    if (rule.tool !== '*' && rule.tool !== call.tool) continue;
    if (rule.pattern != null) {
      if (!hasPath) continue;
      if (!globToRegExp(rule.pattern).test(path)) continue;
    }
    hits.add(rule.effect);
  }

  if (hits.has('deny')) return 'deny';
  if (hits.has('ask')) return 'ask';
  if (hits.has('allow')) return 'allow';
  return 'deny';
}

// @tests
const policy = [
  { tool: 'read_file', pattern: 'src/**', effect: 'allow' },
  { tool: 'read_file', pattern: '**/.env', effect: 'deny' },
  { tool: 'write_file', pattern: 'src/**', effect: 'ask' },
  { tool: 'write_file', pattern: '**/*.lock', effect: 'deny' },
  { tool: '*', pattern: 'secrets/**', effect: 'deny' },
  { tool: 'run_tests', effect: 'allow' },
];

await check('工作区内的读取被放行', () => {
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/app.js' } }, policy), 'allow');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/deep/nested/a.js' } }, policy), 'allow');
  assertEqual(authorize({ tool: 'read_file', args: { path: './src//app.js' } }, policy), 'allow');
});

await check('deny 优先于 allow', () => {
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/config/.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: '.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'a/b/.env' } }, policy), 'deny');
});

await check('路径规范化阻止 .. 与反斜杠绕过', () => {
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src/../.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'src\\config\\.env' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/sub/../../.env' } }, policy), 'deny');
});

await check('写入工作区需要确认，锁文件拒绝', () => {
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/app.js' } }, policy), 'ask');
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/yarn.lock' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/sub/../yarn.lock' } }, policy), 'deny');
});

await check('ask 优先于 allow', () => {
  const local = [
    { tool: 'write_file', pattern: 'src/README.md', effect: 'allow' },
    { tool: 'write_file', pattern: 'src/**', effect: 'ask' },
  ];
  assertEqual(authorize({ tool: 'write_file', args: { path: 'src/README.md' } }, local), 'ask');
});

await check('通配工具与无路径工具', () => {
  assertEqual(authorize({ tool: 'run_tests', args: {} }, policy), 'allow');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'secrets/token.txt' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'web_search', args: {} }, policy), 'deny');
  assertEqual(authorize({ tool: 'write_file', args: {} }, policy), 'deny');
});

await check('没有规则命中时默认拒绝', () => {
  assertEqual(authorize({ tool: 'delete_repo', args: { path: 'src/app.js' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'read_file', args: { path: 'docs/guide.md' } }, policy), 'deny');
  assertEqual(authorize({ tool: 'run_tests', args: {} }, []), 'deny');
});
