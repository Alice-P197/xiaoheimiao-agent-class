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
