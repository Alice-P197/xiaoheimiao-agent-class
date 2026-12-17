// @starter
// 流式渲染缓冲器：把高频 delta 合并成较少的渲染刷新，降低客户端重绘压力。
// createStreamBuffer({ maxChunks = 8, maxChars = 40, onFlush })
// 返回 { push(chunk), flush(), pending() }
// 规则：
// - push(chunk) 将 chunk 追加到待处理缓冲（计数 +1，字符数 += chunk.length）
// - 当“缓冲中的块数 >= maxChunks”或“缓冲字符数 >= maxChars”时立即 flush，push 返回 true；否则返回 false
// - flush()：若缓冲为空返回 ''，不调用 onFlush；否则把缓冲内所有 chunk 原样拼接成一个字符串，
//   清空缓冲与计数，调用 onFlush(combined)，并返回 combined
// - pending() 返回当前缓冲内容（不 flush）
// - 空字符串 chunk 也按一块计数（保持确定性）
function createStreamBuffer({ maxChunks = 8, maxChars = 40, onFlush } = {}) {
  // TODO
  return { push: () => false, flush: () => '', pending: () => '' };
}

// @solution
function createStreamBuffer({ maxChunks = 8, maxChars = 40, onFlush } = {}) {
  const chunks = [];
  let chars = 0;
  const clear = () => {
    chunks.length = 0;
    chars = 0;
  };
  const flush = () => {
    if (chunks.length === 0) return '';
    const combined = chunks.join('');
    clear();
    if (typeof onFlush === 'function') onFlush(combined);
    return combined;
  };
  return {
    push(chunk) {
      const text = chunk == null ? '' : String(chunk);
      chunks.push(text);
      chars += text.length;
      if (chunks.length >= maxChunks || chars >= maxChars) {
        flush();
        return true;
      }
      return false;
    },
    flush,
    pending() {
      return chunks.join('');
    },
  };
}

// @tests
await check('未达到阈值时不刷新', () => {
  const flushes = [];
  const buf = createStreamBuffer({ maxChunks: 3, maxChars: 10, onFlush: (s) => flushes.push(s) });
  assertEqual(buf.push('你'), false);
  assertEqual(buf.push('好'), false);
  assertEqual(buf.pending(), '你好');
  assertEqual(flushes.length, 0);
});

await check('达到 maxChunks 时自动合并刷新', () => {
  const flushes = [];
  let lastReturn = null;
  const buf = createStreamBuffer({ maxChunks: 3, maxChars: 100, onFlush: (s) => flushes.push(s) });
  buf.push('a');
  buf.push('b');
  lastReturn = buf.push('c');
  assertEqual(lastReturn, true);
  assertEqual(flushes.join('|'), 'abc');
  assertEqual(buf.pending(), '');
  buf.push('d');
  buf.flush();
  assertEqual(flushes.join('|'), 'abc|d');
});

await check('达到 maxChars 时自动刷新', () => {
  const flushes = [];
  const buf = createStreamBuffer({ maxChunks: 100, maxChars: 5, onFlush: (s) => flushes.push(s) });
  assertEqual(buf.push('ab'), false);
  assertEqual(buf.push('cde'), true);
  assertEqual(flushes[0], 'abcde');
  assertEqual(buf.pending(), '');
});

await check('手动 flush 返回合并串，空缓冲不触发回调', () => {
  const flushes = [];
  const buf = createStreamBuffer({ onFlush: (s) => flushes.push(s) });
  assertEqual(buf.flush(), '');
  assertEqual(flushes.length, 0);
  buf.push('第一段');
  buf.push('第二段');
  assertEqual(buf.flush(), '第一段第二段');
  assertEqual(flushes[0], '第一段第二段');
  assertEqual(buf.flush(), '');
});

await check('空字符串 chunk 也计数并保持顺序', () => {
  const flushes = [];
  const buf = createStreamBuffer({ maxChunks: 2, maxChars: 100, onFlush: (s) => flushes.push(s) });
  assertEqual(buf.push(''), false);
  assertEqual(buf.push('x'), true);
  assertEqual(flushes[0], 'x');
});
