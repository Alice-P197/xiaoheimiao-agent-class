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
