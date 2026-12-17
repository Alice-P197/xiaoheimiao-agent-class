// @starter
// 滑动窗口文本切块器：尽量在句子边界切开，并保留相邻块的重叠。
// chunkText(text, { size = 100, overlap = 20 } = {})
// 返回 [{ index, text, start, end }]，start/end 为原文字符下标（左闭右开）。
// 规则：
// 1. size <= 0 或 overlap < 0 或 overlap >= size → throw Error('切块参数不合法')
// 2. 从 pos = 0 开始：end = Math.min(pos + size, text.length)
// 3. 若 end < text.length：在 [pos + Math.ceil(size / 2), end - 1] 范围内从后往前找
//    最后一个句子边界字符（。！？.!?\n）；找到则令 end = 该下标 + 1
// 4. 输出 text.slice(pos, end)；若 end >= text.length 结束
// 5. 下一个 pos = Math.max(end - overlap, pos + 1)（末尾不足时循环自然结束）
// 6. 空字符串返回 []
function chunkText(text, { size = 100, overlap = 20 } = {}) {
  // TODO
  return [];
}

// @solution
function chunkText(text, { size = 100, overlap = 20 } = {}) {
  if (!Number.isFinite(size) || !Number.isFinite(overlap) || size <= 0 || overlap < 0 || overlap >= size) {
    throw new Error('切块参数不合法');
  }
  const s = String(text ?? '');
  if (s.length === 0) return [];
  const boundaries = new Set(['。', '！', '？', '.', '!', '?', '\n']);
  const chunks = [];
  let pos = 0;

  while (pos < s.length) {
    let end = Math.min(pos + size, s.length);
    if (end < s.length) {
      const minEnd = pos + Math.ceil(size / 2);
      for (let i = end - 1; i >= minEnd; i--) {
        if (boundaries.has(s[i])) {
          end = i + 1;
          break;
        }
      }
    }
    chunks.push({ index: chunks.length, text: s.slice(pos, end), start: pos, end });
    if (end >= s.length) break;
    pos = Math.max(end - overlap, pos + 1);
  }
  return chunks;
}

// @tests
await check('空字符串与短文本', () => {
  assertEqual(chunkText('').length, 0);
  const one = chunkText('短文本', { size: 20, overlap: 5 });
  assertEqual(one.length, 1);
  assertEqual(one[0].text, '短文本');
  assertEqual(one[0].index, 0);
  assertEqual(one[0].start, 0);
  assertEqual(one[0].end, 3);
});

await check('优先在句子边界结束块', () => {
  const text = '第一句话在这里结束。第二句话也在这里结束。第三句话收尾。';
  const chunks = chunkText(text, { size: 16, overlap: 4 });
  assert(chunks[0].text.endsWith('。'), '第一块应在句号处结束，实际: ' + chunks[0].text);
  assert(chunks[0].text.length <= 16, '块长不应超过 size');
  assert(chunks[0].text.startsWith('第一句话'), '第一块应从开头开始');
});

await check('重叠区域正确且块长不超过 size', () => {
  const text = '甲'.repeat(25) + '。' + '乙'.repeat(25) + '。' + '丙'.repeat(25) + '。';
  const chunks = chunkText(text, { size: 30, overlap: 6 });
  assert(chunks.length >= 2, '应切成多块');
  for (let i = 0; i < chunks.length; i++) {
    assert(chunks[i].text.length <= 30, '块长不应超过 30');
    assertEqual(chunks[i].start, i === 0 ? 0 : chunks[i].start);
    assertEqual(chunks[i].text, text.slice(chunks[i].start, chunks[i].end));
  }
  for (let i = 1; i < chunks.length; i++) {
    const prev = chunks[i - 1];
    const cur = chunks[i];
    assertEqual(cur.start, prev.end - 6);
    assertEqual(cur.text.slice(0, 6), text.slice(prev.end - 6, prev.end));
  }
  assertEqual(chunks[chunks.length - 1].end, text.length);
});

await check('没有标点时长文本按窗口硬切', () => {
  const text = 'a'.repeat(45);
  const chunks = chunkText(text, { size: 20, overlap: 5 });
  assertEqual(chunks.length, 3);
  assertEqual(chunks[0].text.length, 20);
  assertEqual(chunks[0].text, 'a'.repeat(20));
  assertEqual(chunks[1].start, 15);
  assertEqual(chunks[2].end, 45);
});

await check('非法参数抛出错误', () => {
  for (const [size, overlap] of [[0, 0], [-5, 1], [10, 10], [10, 12], [10, -1]]) {
    let threw = false;
    try {
      chunkText('abc', { size, overlap });
    } catch (e) {
      threw = e.message.includes('切块参数不合法');
    }
    assert(threw, `size=${size}, overlap=${overlap} 应抛错`);
  }
});
