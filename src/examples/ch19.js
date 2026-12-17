function parseArgs(argv, spec) {
  const values = {};
  const positionals = [];
  const errors = [];
  const alias = {};
  for (const [key, def] of Object.entries(spec)) if (def.alias) alias[def.alias] = key;
  let i = 0;
  while (i < argv.length) {
    const tok = argv[i];
    if (tok === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (!tok.startsWith('-') || tok === '-') {
      positionals.push(tok);
      i += 1;
      continue;
    }
    let rawName = tok;
    let value;
    const inline = tok.includes('=');
    if (inline) {
      const eq = tok.indexOf('=');
      rawName = tok.slice(0, eq);
      value = tok.slice(eq + 1);
    }
    const key = rawName.startsWith('--') ? rawName.slice(2) : alias[rawName.slice(1)];
    if (!key || !(key in spec)) {
      errors.push('未知参数: ' + rawName);
      i += 1;
      continue;
    }
    const kind = spec[key].type;
    if (kind === 'boolean') {
      if (inline) errors.push('布尔参数不接受值: ' + key);
      else values[key] = true;
      i += 1;
      continue;
    }
    if (!inline) {
      const next = argv[i + 1];
      const numeric = kind === 'number' && next !== undefined && next.trim() !== '' && Number.isFinite(Number(next));
      if (next === undefined || (next.startsWith('-') && next !== '-' && !numeric)) {
        errors.push('缺少参数值: ' + key);
        i += 1;
        continue;
      }
      value = next;
      i += 2;
    } else {
      i += 1;
    }
    if (kind === 'number') {
      const num = Number(value);
      if (value === '' || !Number.isFinite(num)) {
        errors.push('参数不是数字: ' + key);
        continue;
      }
      values[key] = num;
    } else {
      values[key] = value;
    }
  }
  return { values, positionals, errors };
}

const spec = { prompt: { type: 'string', alias: 'p' }, max: { type: 'number' }, verbose: { type: 'boolean', alias: 'v' } };
const { values, positionals, errors } = parseArgs(['run', '-p', '修复登录', '--max', '-3', '--', '--literal'], spec);
console.log(`prompt=${values.prompt} | max=${values.max} | verbose=${values.verbose ?? false} | positionals=${positionals.join(',')} | errors=${errors.length}`);

function diffLines(oldLines, newLines) {
  const n = oldLines.length;
  const m = newLines.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = oldLines[i] === newLines[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      ops.push(['equal', oldLines[i]]);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push(['remove', oldLines[i]]);
      i += 1;
    } else {
      ops.push(['add', newLines[j]]);
      j += 1;
    }
  }
  while (i < n) ops.push(['remove', oldLines[i++]]);
  while (j < m) ops.push(['add', newLines[j++]]);
  return ops;
}

const ops = diffLines(['a', 'old', 'c'], ['a', 'new', 'c']);
const count = (t) => ops.filter((op) => op[0] === t).length;
console.log('diff:', ops.map((op) => op[0]).join(','), `| added=${count('add')} removed=${count('remove')} unchanged=${count('equal')}`);
