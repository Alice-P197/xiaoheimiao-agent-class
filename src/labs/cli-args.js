// @starter
// CLI 参数解析器：parseArgs(argv, spec) → { values, positionals, errors }
// spec: {
//   flags: {
//     prompt: { type: 'string', alias: 'p' },
//     verbose: { type: 'boolean', alias: 'v' },
//     max: { type: 'number' },
//   },
//   defaults: { ... }   // 可选
// }
// 规则：
// - argv 中的元素逐个处理；'--' 之后的所有元素进入 positionals（不再解析为 flag）
// - 支持 `--key=value`、`--key value`、`-p value`、`-v`（boolean 不带值）
// - boolean flag 若写成 `--key=value` → 错误 `布尔参数不接受值: key`
// - string/number flag 缺少值（后面没有元素，或下一个元素以 '-' 开头且不是单独 '-'）→ 错误 `缺少参数值: key`
//   例外：number flag 后面紧跟的 token 若能被解析为数字（如 -3），视为它的值而不是新 flag
// - number 无法解析为有限数 → 错误 `参数不是数字: key`
// - 未知 flag → 错误 `未知参数: 名称`（保留原始写法，如 '--foo' 或 '-x'）
// - 同一 flag 重复出现时后者覆盖前者
// - 不在 argv 中出现的 flag 使用 defaults 对应值（若有）
// - 不以 '-' 开头的元素进入 positionals
// - errors 按发现顺序记录；发生错误的 flag 不写入 values；解析继续
function parseArgs(argv, spec = {}) {
  // TODO
  return { values: {}, positionals: [], errors: [] };
}

// @solution
function parseArgs(argv, spec = {}) {
  const flags = spec.flags ?? {};
  const aliasMap = new Map();
  for (const [name, def] of Object.entries(flags)) {
    if (def.alias) aliasMap.set(def.alias, name);
  }
  const values = {};
  for (const [name, def] of Object.entries(flags)) {
    if (spec.defaults && name in spec.defaults) values[name] = spec.defaults[name];
    else if (def.default !== undefined) values[name] = def.default;
  }
  const positionals = [];
  const errors = [];
  const tokens = Array.isArray(argv) ? argv : [];
  let i = 0;

  while (i < tokens.length) {
    const token = String(tokens[i]);
    if (token === '--') {
      positionals.push(...tokens.slice(i + 1).map(String));
      break;
    }
    if (!token.startsWith('-') || token === '-') {
      positionals.push(token);
      i += 1;
      continue;
    }

    let rawName = token;
    let inlineValue;
    let hasInline = false;
    const eq = token.indexOf('=');
    if (eq > 0) {
      rawName = token.slice(0, eq);
      inlineValue = token.slice(eq + 1);
      hasInline = true;
    }
    let name = null;
    if (rawName.startsWith('--')) name = rawName.slice(2);
    else if (rawName.startsWith('-') && rawName.length === 2) name = aliasMap.get(rawName.slice(1)) ?? null;
    const def = name ? flags[name] : null;
    if (!def) {
      errors.push('未知参数: ' + rawName);
      i += 1;
      continue;
    }

    if (def.type === 'boolean') {
      if (hasInline) {
        errors.push('布尔参数不接受值: ' + name);
      } else {
        values[name] = true;
      }
      i += 1;
      continue;
    }

    let raw;
    if (hasInline) {
      raw = inlineValue;
      i += 1;
    } else {
      const next = tokens[i + 1];
      const nextStr = next === undefined ? '' : String(next);
      const looksLikeFlag = nextStr.startsWith('-') && nextStr !== '-';
      const numericLiteral = def.type === 'number' && nextStr.trim() !== '' && Number.isFinite(Number(nextStr));
      if (next === undefined || (looksLikeFlag && !numericLiteral)) {
        errors.push('缺少参数值: ' + name);
        i += 1;
        continue;
      }
      raw = String(next);
      i += 2;
    }

    if (def.type === 'number') {
      const num = Number(raw);
      if (raw === '' || !Number.isFinite(num)) {
        errors.push('参数不是数字: ' + name);
        continue;
      }
      values[name] = num;
    } else {
      values[name] = raw;
    }
  }
  return { values, positionals, errors };
}

// @tests
const cliSpec = {
  flags: {
    prompt: { type: 'string', alias: 'p' },
    verbose: { type: 'boolean', alias: 'v' },
    max: { type: 'number' },
    model: { type: 'string', default: 'auto' },
  },
  defaults: { prompt: '', verbose: false },
};

await check('解析字符串、数字、布尔与别名', () => {
  const r = parseArgs(['run', '-p', '修复登录', '--max=5', '-v', '--model', 'pro'], cliSpec);
  assertEqual(r.errors.length, 0);
  assertEqual(r.positionals.join(','), 'run');
  assertEqual(r.values.prompt, '修复登录');
  assertEqual(r.values.max, 5);
  assertEqual(r.values.verbose, true);
  assertEqual(r.values.model, 'pro');
});

await check('默认值与重复 flag 后者覆盖', () => {
  const r = parseArgs(['--model', 'small', '--model', 'large'], cliSpec);
  assertEqual(r.values.model, 'large');
  assertEqual(r.values.prompt, '');
  assertEqual(r.values.verbose, false);
});

await check('-- 之后的参数全部作为位置参数', () => {
  const r = parseArgs(['exec', '--', '--not-a-flag', '-v', 'file.js'], cliSpec);
  assertEqual(r.errors.length, 0);
  assertEqual(r.positionals.join('|'), 'exec|--not-a-flag|-v|file.js');
  assertEqual(r.values.verbose, false);
});

await check('缺少参数值与非法数字', () => {
  const r1 = parseArgs(['--prompt'], cliSpec);
  assertEqual(r1.errors.join(','), '缺少参数值: prompt');
  const r2 = parseArgs(['-p', '--verbose'], cliSpec);
  assert(r2.errors.some((e) => e.includes('缺少参数值: prompt')), '下一个 token 是 flag 应视为缺少值');
  assertEqual(r2.values.verbose, true);
  const r3 = parseArgs(['--max', 'abc'], cliSpec);
  assertEqual(r3.errors.join(','), '参数不是数字: max');
  assert(!('max' in r3.values), '解析失败的参数不应写入 values');
});

await check('未知参数与布尔参数不接受值', () => {
  const r = parseArgs(['--foo', '-x', '--verbose=true', 'pos'], cliSpec);
  assert(r.errors.some((e) => e.includes('未知参数: --foo')), '应报告 --foo');
  assert(r.errors.some((e) => e.includes('未知参数: -x')), '应报告 -x');
  assert(r.errors.some((e) => e.includes('布尔参数不接受值: verbose')), '应报告布尔值错误');
  assertEqual(r.positionals.join(','), 'pos');
  assertEqual(r.values.verbose, false);
});

await check('负数与空字符串值可被解析', () => {
  const r1 = parseArgs(['--max', '-3', '--prompt=-hello'], cliSpec);
  assertEqual(r1.errors.length, 0, '负数字面量作为数字参数值应被接受');
  assertEqual(r1.values.max, -3);
  assertEqual(r1.values.prompt, '-hello');
  const r2 = parseArgs(['--prompt='], cliSpec);
  assertEqual(r2.errors.length, 0);
  assertEqual(r2.values.prompt, '');
});
