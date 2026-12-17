// Runs every chapter's Python and JavaScript example, verifies they execute,
// reports any output mismatch, and writes real outputs to src/data/exampleOutputs.json.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputs = {};
let failed = 0;
let mismatched = 0;

const names = [
  ...Array.from({ length: 20 }, (_, i) => `ch${String(i + 1).padStart(2, '0')}`),
  'capstone',
];
let compared = 0;

for (const name of names) {
  const isCapstone = name === 'capstone';
  const pyFile = path.join(root, 'src/examples', `${name}.py`);
  const jsFile = path.join(root, 'src/examples', `${name}.js`);
  let pyOut = '';
  let jsOut = '';
  try {
    pyOut = execFileSync('python', ['-X', 'utf8', '-I', pyFile], { encoding: 'utf8', timeout: 20000 })
      .replace(/\r\n/g, '\n')
      .trimEnd();
  } catch (err) {
    failed += 1;
    console.log(`FAIL  ${name}.py: ${err.stderr || err.message}`);
  }
  try {
    jsOut = execFileSync(process.execPath, [jsFile], { encoding: 'utf8', timeout: 20000 })
      .replace(/\r\n/g, '\n')
      .trimEnd();
  } catch (err) {
    failed += 1;
    console.log(`FAIL  ${name}.js: ${err.stderr || err.message}`);
  }
  outputs[isCapstone ? 'capstone' : Number(name.slice(2))] = { python: pyOut, js: jsOut };
  compared += 1;
  if (pyOut && jsOut && pyOut !== jsOut) {
    mismatched += 1;
    console.log(`DIFF  ${name}: python and js outputs differ`);
    console.log('  py> ' + pyOut.split('\n').join('\n  py> '));
    console.log('  js> ' + jsOut.split('\n').join('\n  js> '));
  } else if (pyOut) {
    console.log(`PASS  ${name}  ${pyOut.split('\n').length} output lines match`);
  }
}

fs.writeFileSync(path.join(root, 'src/data/exampleOutputs.json'), JSON.stringify(outputs, null, 2) + '\n', 'utf8');
if (failed > 0) {
  console.error(`\n${failed} example(s) failed to execute`);
  process.exit(1);
}
console.log(`\nAll ${compared} example pairs executed (20 chapters + capstone; ${mismatched} output mismatches).`);
