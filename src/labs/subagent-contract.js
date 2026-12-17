// @starter
// 子智能体契约：构造最小 Brief，并按契约验收子智能体返回。
// buildBrief({ role, goal, scope = [], constraints = [], maxTurns = 8, returnFields = ['summary', 'evidence'] })
// 规则：
// - role、goal 必须是非空字符串（trim 后），否则 throw Error('role 与 goal 不能为空')
// - maxTurns 必须是 1~20 的整数，否则 throw Error('maxTurns 必须在 1 到 20 之间')
// - scope、constraints、returnFields 去重并去空；returnFields 缺省为 ['summary', 'evidence']，若为空数组则 throw Error('returnFields 不能为空')
// - 返回规范化后的新对象（不冻结）
//
// acceptResult(result, brief) → { ok, errors }
// 规则：
// - result 不是普通对象 → errors: ['结果必须是对象']
// - brief.returnFields 中每个字段必须在 result 中存在且“非空”：
//   非 undefined/null、非空字符串（trim 后）、非空数组；否则 errors: [`缺少返回字段: ${field}`]
// - result.turns 若提供：必须 <= brief.maxTurns，否则 errors: [`轮数 ${turns} 超过上限 ${brief.maxTurns}`]
// - result.touchedFiles 若提供：数组中的每个路径必须落在 brief.scope 的某个前缀内
//   （路径等于某个 scope，或以 scope + '/' 开头；scope 为空表示不允许修改任何文件），
//   否则 errors: [`越界文件: ${path}`]；若 brief.scope 为空而提供非空 touchedFiles，同样视为越界
// - ok = errors.length === 0
function buildBrief(spec = {}) {
  // TODO
  return {};
}

function acceptResult(result, brief) {
  // TODO
  return { ok: false, errors: ['尚未实现'] };
}

// @solution
function cleanList(list) {
  return [...new Set((Array.isArray(list) ? list : []).map((x) => String(x).trim()).filter(Boolean))];
}

function buildBrief({ role, goal, scope = [], constraints = [], maxTurns = 8, returnFields = ['summary', 'evidence'] } = {}) {
  const r = String(role ?? '').trim();
  const g = String(goal ?? '').trim();
  if (!r || !g) throw new Error('role 与 goal 不能为空');
  if (!Number.isInteger(maxTurns) || maxTurns < 1 || maxTurns > 20) throw new Error('maxTurns 必须在 1 到 20 之间');
  const fields = cleanList(returnFields);
  if (fields.length === 0) throw new Error('returnFields 不能为空');
  return { role: r, goal: g, scope: cleanList(scope), constraints: cleanList(constraints), maxTurns, returnFields: fields };
}

function isEmptyValue(v) {
  if (v === undefined || v === null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function acceptResult(result, brief) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    return { ok: false, errors: ['结果必须是对象'] };
  }
  const errors = [];
  for (const field of brief.returnFields ?? []) {
    if (isEmptyValue(result[field])) errors.push(`缺少返回字段: ${field}`);
  }
  if (result.turns !== undefined && result.turns > brief.maxTurns) {
    errors.push(`轮数 ${result.turns} 超过上限 ${brief.maxTurns}`);
  }
  if (Array.isArray(result.touchedFiles)) {
    for (const raw of result.touchedFiles) {
      const path = String(raw);
      const allowed = (brief.scope ?? []).some((prefix) => path === prefix || path.startsWith(prefix + '/'));
      if (!allowed) errors.push(`越界文件: ${path}`);
    }
  }
  return { ok: errors.length === 0, errors };
}

// @tests
await check('buildBrief 填充默认值并去重', () => {
  const b = buildBrief({ role: ' repo-explorer ', goal: '定位登录 500 错误', scope: ['src/auth/', 'src/auth/'], constraints: ['只读', ''], maxTurns: 6 });
  assertEqual(b.role, 'repo-explorer');
  assertEqual(b.goal, '定位登录 500 错误');
  assertEqual(b.scope.join(','), 'src/auth/');
  assertEqual(b.constraints.join(','), '只读');
  assertEqual(b.maxTurns, 6);
  assertEqual(b.returnFields.join(','), 'summary,evidence');
});

await check('buildBrief 拒绝非法输入', () => {
  const cases = [
    [{ goal: 'x' }, 'role 与 goal 不能为空'],
    [{ role: 'a', goal: '  ' }, 'role 与 goal 不能为空'],
    [{ role: 'a', goal: 'g', maxTurns: 0 }, 'maxTurns 必须在 1 到 20 之间'],
    [{ role: 'a', goal: 'g', maxTurns: 21 }, 'maxTurns 必须在 1 到 20 之间'],
    [{ role: 'a', goal: 'g', maxTurns: 2.5 }, 'maxTurns 必须在 1 到 20 之间'],
    [{ role: 'a', goal: 'g', returnFields: [] }, 'returnFields 不能为空'],
  ];
  for (const [spec, expected] of cases) {
    let msg = '';
    try {
      buildBrief(spec);
    } catch (e) {
      msg = e.message;
    }
    assertEqual(msg, expected);
  }
});

await check('合格结果通过验收', () => {
  const brief = buildBrief({ role: 'explorer', goal: '找 bug', scope: ['src/auth'], maxTurns: 6 });
  const r = acceptResult({ summary: '定位到 session 写入', evidence: ['src/auth/session.ts:42'], turns: 5, touchedFiles: ['src/auth/session.ts'] }, brief);
  assertEqual(r.ok, true);
  assertEqual(r.errors.length, 0);
});

await check('缺少字段或字段为空时报错', () => {
  const brief = buildBrief({ role: 'explorer', goal: '找 bug', scope: ['src/auth'] });
  const r = acceptResult({ summary: '   ', evidence: [] }, brief);
  assertEqual(r.ok, false);
  assert(r.errors.some((e) => e.includes('summary')), '应报告 summary');
  assert(r.errors.some((e) => e.includes('evidence')), '应报告 evidence');
  const notObj = acceptResult(null, brief);
  assertEqual(notObj.errors[0], '结果必须是对象');
});

await check('越界文件与轮数超限被拒绝', () => {
  const brief = buildBrief({ role: 'explorer', goal: '找 bug', scope: ['src/auth'], maxTurns: 4 });
  const r = acceptResult(
    { summary: 'ok', evidence: ['e'], turns: 7, touchedFiles: ['src/auth/a.ts', 'secrets/key.txt', '.env'] },
    brief
  );
  assertEqual(r.ok, false);
  assert(r.errors.some((e) => e.includes('轮数 7')), '应报告轮数超限');
  assert(r.errors.some((e) => e.includes('越界文件: secrets/key.txt')), '应报告越界文件');
  assert(r.errors.some((e) => e.includes('越界文件: .env')), '应报告越界文件');
  assert(!r.errors.some((e) => e.includes('src/auth/a.ts')), '合法文件不应报错');
});

await check('scope 为空时禁止任何文件修改', () => {
  const brief = buildBrief({ role: 'reader', goal: '总结', scope: [] });
  assertEqual(acceptResult({ summary: 's', evidence: ['e'], touchedFiles: [] }, brief).ok, true);
  const r = acceptResult({ summary: 's', evidence: ['e'], touchedFiles: ['README.md'] }, brief);
  assertEqual(r.ok, false);
  assert(r.errors[0].includes('越界文件: README.md'), '应报告越界');
});
