// @starter
// 行级 Diff：diffLines(oldText, newText) → { ops, stats, changed }
// ops: [{ type: 'equal' | 'remove' | 'add', text }]
// stats: { added, removed, unchanged }
// 规则：
// - 按行切分：先统一 \r\n 为 \n，再按 \n split（空字符串视为 [] 行；'a\n' 视为 ['a', '']）
// - 使用 LCS（最长公共子序列）生成最短编辑脚本：
//   当 dp[i+1][j] >= dp[i][j+1] 时优先输出 remove，否则输出 add；字符相等时输出 equal
// - 应用 ops 的结果应满足：把 remove 删除后的 old 行 与 add 加入后的 new 行 都能还原
// - stats 统计各类型数量；changed = added + removed > 0
// 不修改入参字符串。
function diffLines(oldText, newText) {
  // TODO
  return { ops: [], stats: { added: 0, removed: 0, unchanged: 0 }, changed: false };
}

// @solution
function splitLines(text) {
  const s = String(text ?? '').replace(/\r\n?/g, '\n');
  if (s === '') return [];
  return s.split('\n');
}

function diffLines(oldText, newText) {
  const a = splitLines(oldText);
  const b = splitLines(newText);
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ type: 'equal', text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'remove', text: a[i] });
      i += 1;
    } else {
      ops.push({ type: 'add', text: b[j] });
      j += 1;
    }
  }
  while (i < n) ops.push({ type: 'remove', text: a[i++] });
  while (j < m) ops.push({ type: 'add', text: b[j++] });

  const stats = { added: 0, removed: 0, unchanged: 0 };
  for (const op of ops) {
    if (op.type === 'add') stats.added += 1;
    else if (op.type === 'remove') stats.removed += 1;
    else stats.unchanged += 1;
  }
  return { ops, stats, changed: stats.added + stats.removed > 0 };
}

// @tests
function applyOps(ops) {
  const oldLines = ops.filter((o) => o.type !== 'add').map((o) => o.text);
  const newLines = ops.filter((o) => o.type !== 'remove').map((o) => o.text);
  return { oldText: oldLines.join('\n'), newText: newLines.join('\n') };
}

await check('相同文本只有 equal', () => {
  const r = diffLines('a\nb\nc', 'a\nb\nc');
  assertEqual(r.changed, false);
  assertEqual(r.ops.length, 3);
  assert(r.ops.every((o) => o.type === 'equal'), '应全部为 equal');
  assertEqual(JSON.stringify(r.stats), JSON.stringify({ added: 0, removed: 0, unchanged: 3 }));
});

await check('纯新增与纯删除', () => {
  const add = diffLines('a\nb', 'a\nb\nc\nd');
  assertEqual(add.stats.added, 2);
  assertEqual(add.stats.removed, 0);
  assertEqual(applyOps(add.ops).newText, 'a\nb\nc\nd');
  const del = diffLines('a\nb\nc', 'a');
  assertEqual(del.stats.removed, 2);
  assertEqual(del.stats.added, 0);
  assertEqual(applyOps(del.ops).oldText, 'a\nb\nc');
});

await check('修改一行产生 remove + add', () => {
  const r = diffLines('a\nold\nc', 'a\nnew\nc');
  assertEqual(r.changed, true);
  assertEqual(r.stats.unchanged, 2);
  assertEqual(r.stats.removed, 1);
  assertEqual(r.stats.added, 1);
  const types = r.ops.map((o) => o.type).join(',');
  assertEqual(types, 'equal,remove,add,equal');
  assertEqual(applyOps(r.ops).newText, 'a\nnew\nc');
});

await check('空文本与末尾空行', () => {
  const fromEmpty = diffLines('', 'a\nb');
  assertEqual(fromEmpty.ops.map((o) => o.type).join(','), 'add,add');
  const toEmpty = diffLines('a\nb', '');
  assertEqual(toEmpty.ops.map((o) => o.type).join(','), 'remove,remove');
  const trailing = diffLines('a', 'a\n');
  assertEqual(trailing.stats.added, 1);
  assertEqual(applyOps(trailing.ops).newText, 'a\n');
  assertEqual(diffLines('', '').ops.length, 0);
});

await check('混合修改可还原旧文本与新文本（含 CRLF）', () => {
  const oldText = 'function a() {\r\n  return 1\r\n}\r\n\r\nconsole.log(a())';
  const newText = 'function a() {\n  return 2\n}\n\nconsole.log(a())\n// end';
  const r = diffLines(oldText, newText);
  const applied = applyOps(r.ops);
  assertEqual(applied.oldText, oldText.replace(/\r\n?/g, '\n'));
  assertEqual(applied.newText, newText);
  assertEqual(r.stats.unchanged + r.stats.removed, oldText.replace(/\r\n?/g, '\n').split('\n').length);
  assertEqual(r.stats.unchanged + r.stats.added, newText.split('\n').length);
});
