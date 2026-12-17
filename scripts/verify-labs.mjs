// Verifies every lab in Node: solution must pass all checks, starter must fail.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runtime = fs.readFileSync(path.join(root, 'src/runner/runtime.js'), 'utf8');
(0, eval)(runtime);

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

function formatLog(args) {
  return args
    .map((v) => (typeof v === 'string' ? v : (() => { try { return JSON.stringify(v); } catch { return String(v); } })()))
    .join(' ');
}

async function runLab(labId, kind) {
  const dir = path.join(root, 'src/labs', labId);
  const code = fs.readFileSync(path.join(dir, `${kind}.js`), 'utf8');
  const tests = fs.readFileSync(path.join(dir, 'tests.js'), 'utf8');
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
  .filter((name) => fs.statSync(path.join(root, 'src/labs', name)).isDirectory())
  .sort();

let failed = 0;
for (const labId of labIds) {
  const solution = await runLab(labId, 'solution');
  const failedChecks = solution.results.filter((c) => !c.ok);
  const solved = !solution.error && failedChecks.length === 0 && solution.results.length > 0;

  const starter = await runLab(labId, 'starter');
  const starterFails = Boolean(starter.error) || starter.results.some((c) => !c.ok) || starter.results.length === 0;
  const starterRanChecks = starter.results.length > 0;

  if (solved) {
    console.log(`PASS  ${labId}  (${solution.results.length} checks; starter fails ${starter.results.filter((c) => !c.ok).length}/${starter.results.length})`);
  } else {
    failed += 1;
    console.log(`FAIL  ${labId}`);
    if (solution.error) console.log('   error:', solution.error.split('\n').slice(0, 4).join('\n          '));
    for (const c of failedChecks) console.log(`   x ${c.name}: ${c.error}`);
    if (solution.results.length === 0) console.log('   no checks recorded');
  }
  if (!starterFails) {
    failed += 1;
    console.log(`FAIL  ${labId} starter unexpectedly passes`);
  }
  if (!starterRanChecks) {
    console.log(`NOTE  ${labId} starter has no recorded checks (syntax/runtime error before checks)`);
  }
}

if (failed > 0) {
  console.error(`\n${failed} lab(s) failed verification`);
  process.exit(1);
}
console.log(`\nAll ${labIds.length} labs verified.`);
