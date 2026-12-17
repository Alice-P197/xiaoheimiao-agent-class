// @starter
// 工具结果裁剪器：长输出会挤爆上下文，保留头尾并标注截断信息。
// clipToolResult(content, { maxChars = 200, headRatio = 0.6 } = {})
// 规则（按 Unicode 码点计数，避免把 emoji 劈成两半）：
// 1. maxChars <= 0 返回 ''
// 2. 码点长度 <= maxChars 原样返回
// 3. headCount = Math.floor(maxChars * headRatio)
//    tailCount = maxChars - headCount
//    removed = total - headCount - tailCount
//    返回 `${head}\n…[截断 ${removed} 字符]…\n${tail}`
// 4. headRatio 会被夹在 [0, 1]；headCount 或 tailCount 为 0 时对应部分为空字符串
function clipToolResult(content, { maxChars = 200, headRatio = 0.6 } = {}) {
  // TODO
  return String(content ?? '');
}

// @solution
function clipToolResult(content, { maxChars = 200, headRatio = 0.6 } = {}) {
  const text = String(content ?? '');
  if (maxChars <= 0) return '';
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  const ratio = Math.min(1, Math.max(0, headRatio));
  const headCount = Math.floor(maxChars * ratio);
  const tailCount = maxChars - headCount;
  const head = chars.slice(0, headCount).join('');
  const tail = tailCount > 0 ? chars.slice(chars.length - tailCount).join('') : '';
  const removed = chars.length - headCount - tailCount;
  return `${head}\n…[截断 ${removed} 字符]…\n${tail}`;
}

// @tests
await check('短内容原样返回', () => {
  assertEqual(clipToolResult('hello', { maxChars: 10 }), 'hello');
  assertEqual(clipToolResult('12345', { maxChars: 5 }), '12345');
});

await check('长内容保留头尾并标注截断字符数', () => {
  const text = 'A'.repeat(30) + 'B'.repeat(30) + 'C'.repeat(40); // 100
  const out = clipToolResult(text, { maxChars: 20, headRatio: 0.5 });
  assertEqual(out, 'A'.repeat(10) + '\n…[截断 80 字符]…\n' + 'C'.repeat(10));
});

await check('默认 0.6 头部比例', () => {
  const text = 'x'.repeat(50) + 'y'.repeat(50);
  const out = clipToolResult(text, { maxChars: 10 });
  assert(out.startsWith('x'.repeat(6) + '\n'), '头部应保留 6 个字符');
  assert(out.endsWith('\n' + 'y'.repeat(4)), '尾部应保留 4 个字符');
  assert(out.includes('截断 90 字符'), '应标注实际截断数');
});

await check('按码点裁剪，不劈开 emoji', () => {
  const text = '😺'.repeat(10);
  const out = clipToolResult(text, { maxChars: 4, headRatio: 0.5 });
  assertEqual(out, '😺😺\n…[截断 6 字符]…\n😺😺');
});

await check('边界比例与 maxChars', () => {
  const text = 'abcdefghij';
  assertEqual(clipToolResult(text, { maxChars: 4, headRatio: 1 }), 'abcd\n…[截断 6 字符]…\n');
  assertEqual(clipToolResult(text, { maxChars: 4, headRatio: 0 }), '\n…[截断 6 字符]…\nghij');
  assertEqual(clipToolResult(text, { maxChars: 0 }), '');
  assertEqual(clipToolResult('', { maxChars: 10 }), '');
});
