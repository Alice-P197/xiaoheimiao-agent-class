// Verifies every lab in Node: solution must pass all checks, starter must fail.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runtime = fs.readFileSync(path.join(root, 'src/runner/runtime.js'), 'utf8');
(0, eval)(runtime);

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

export function splitLabSource(raw) {
  const text = raw.replace(/\r\n?/g, '\n');
  const parts = {};
  let current = null;
  for (const line of text.split('\n')) {
    const m = line.match(/^\/\/ @(starter|solution|tests)\s*$/);
    if (m) {
      current = m[1];
      parts[current] = [];
    } else if (current) {
      parts[current].push(line);
    }
  }
  return {
    starter: (parts.starter ?? []).join('\n').trim() + '\n',
    solution: (parts.solution ?? []).join('\n').trim() + '\n',
    tests: (parts.tests ?? []).join('\n').trim() + '\n',
  };
}

function formatLog(args) {
  return args
    .map((v) => (typeof v === 'string' ? v : (() => { try { return JSON.stringify(v); } catch { return String(v); } })()))
    .join(' ');
}

async function runLabSource(code, tests) {
  const logs = [];
  const results = [];

  globalThis.check = async (name, fn) => {
    try {
      await fn();
      results.push({ name, ok: true });
    } catch (err) {
      results.push({ name, ok: false, error: err && err.message ? err.message : String(err) });
    }
  };
  globalThis.assert = (cond, message) => {
    if (!cond) throw new Error(message || '断言失败');
  };
  globalThis.assertEqual = (actual, expected, message) => {
    if (!Object.is(actual, expected)) {
      throw new Error(
        `${message ? message + '：' : ''}期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`
      );
    }
  };

  const fakeConsole = {
    log: (...a) => logs.push({ level: 'log', text: formatLog(a) }),
    info: (...a) => logs.push({ level: 'info', text: formatLog(a) }),
    warn: (...a) => logs.push({ level: 'warn', text: formatLog(a) }),
    error: (...a) => logs.push({ level: 'error', text: formatLog(a) }),
  };

  let error = null;
  try {
    const fn = new AsyncFunction('console', `${code}\n;\n${tests}\n;`);
    await fn(fakeConsole);
  } catch (err) {
    error = err && err.stack ? err.stack : String(err);
  }
  return { results, error, logs };
}

const labIds = fs
  .readdirSync(path.join(root, 'src/labs'))
  .filter((name) => name.endsWith('.js'))
  .map((name) => name.replace(/\.js$/, ''))
  .sort();

let failed = 0;
let totalChecks = 0;
for (const labId of labIds) {
  const raw = fs.readFileSync(path.join(root, 'src/labs', `${labId}.js`), 'utf8');
  const parts = splitLabSource(raw);
  if (!parts.starter.trim() || !parts.solution.trim() || !parts.tests.trim()) {
    failed += 1;
    console.log(`FAIL  ${labId}  missing @starter / @solution / @tests section`);
    continue;
  }
  const solution = await runLabSource(parts.solution, parts.tests);
  const failedChecks = solution.results.filter((c) => !c.ok);
  const solved = !solution.error && failedChecks.length === 0 && solution.results.length > 0;

  const starter = await runLabSource(parts.starter, parts.tests);
  const starterFails = Boolean(starter.error) || starter.results.some((c) => !c.ok) || starter.results.length === 0;

  totalChecks += solution.results.length;
  if (solved) {
    console.log(`PASS  ${labId.padEnd(22)} (${String(solution.results.length).padStart(2)} checks; starter fails ${starter.results.filter((c) => !c.ok).length}/${starter.results.length})`);
  } else {
    failed += 1;
    console.log(`FAIL  ${labId}`);
    if (solution.error) console.log('   error:', solution.error.split('\n').slice(0, 5).join('\n          '));
    for (const c of failedChecks) console.log(`   x ${c.name}: ${c.error}`);
    if (solution.results.length === 0) console.log('   no checks recorded');
  }
  if (!starterFails) {
    failed += 1;
    console.log(`FAIL  ${labId} starter unexpectedly passes`);
  }
}

if (failed > 0) {
  console.error(`\n${failed} lab(s) failed verification`);
  process.exit(1);
}
console.log(`\nAll ${labIds.length} labs verified (${totalChecks} checks).`);
