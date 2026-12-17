// @starter
// SSE（Server-Sent Events）流式解析器。
// createSSEParser() 返回 { push(chunk), flush() }，二者都返回事件数组 [{ event, data }]。
// 规则：
// - 事件之间以空行分隔（\n\n 或 \r\n\r\n），事件可能被任意切分到多个 chunk 中
// - `data:` 行去掉冒号后的一个可选空格；多个 data 行用 \n 连接
// - `event:` 行指定事件类型，缺省为 'message'
// - 以 `:` 开头的注释行忽略；没有 data 的块不产生事件
// - data 为 "[DONE]" 的原样保留为事件，由调用方决定含义
// - flush() 解析缓冲区中剩余的不完整块（若有）
function createSSEParser() {
  let buffer = '';
  function parseBlock(block) {
    // TODO
    return null;
  }
  return {
    push(chunk) {
      // TODO
      return [];
    },
    flush() {
      // TODO
      return [];
    },
  };
}

// @solution
function createSSEParser() {
  let buffer = '';
  function parseBlock(block) {
    if (!block.trim()) return null;
    let event = 'message';
    const data = [];
    for (const rawLine of block.split(/\r?\n/)) {
      if (rawLine.startsWith(':')) continue;
      const idx = rawLine.indexOf(':');
      const field = idx === -1 ? rawLine : rawLine.slice(0, idx);
      let value = idx === -1 ? '' : rawLine.slice(idx + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') event = value;
      else if (field === 'data') data.push(value);
    }
    if (data.length === 0) return null;
    return { event, data: data.join('\n') };
  }
  function drain(final) {
    const out = [];
    while (true) {
      const match = buffer.match(/\r?\n\r?\n/);
      if (!match || match.index == null) break;
      const block = buffer.slice(0, match.index);
      buffer = buffer.slice(match.index + match[0].length);
      const parsed = parseBlock(block);
      if (parsed) out.push(parsed);
    }
    if (final && buffer.trim()) {
      const parsed = parseBlock(buffer);
      if (parsed) out.push(parsed);
      buffer = '';
    }
    return out;
  }
  return {
    push(chunk) {
      buffer += String(chunk ?? '');
      return drain(false);
    },
    flush() {
      return drain(true);
    },
  };
}

// @tests
await check('单个 chunk 中的多个事件与 [DONE]', () => {
  const p = createSSEParser();
  const events = p.push('data: {"delta":"你"}\n\ndata: {"delta":"好"}\n\nevent: done\ndata: [DONE]\n\n');
  assertEqual(events.length, 3);
  assertEqual(events[0].data, '{"delta":"你"}');
  assertEqual(events[0].event, 'message');
  assertEqual(events[2].event, 'done');
  assertEqual(events[2].data, '[DONE]');
});

await check('事件被切分到多个 chunk 时正确缓冲', () => {
  const p = createSSEParser();
  assertEqual(p.push('data: {"delta":').length, 0);
  const evs = p.push('"hi"}\n\ndata: [DO');
  assertEqual(evs.length, 1);
  assertEqual(evs[0].data, '{"delta":"hi"}');
  assertEqual(p.push('NE]\n\n')[0].data, '[DONE]');
});

await check('支持 CRLF 换行', () => {
  const p = createSSEParser();
  const evs = p.push('event: token\r\ndata: abc\r\n\r\n');
  assertEqual(evs.length, 1);
  assertEqual(evs[0].event, 'token');
  assertEqual(evs[0].data, 'abc');
});

await check('多行 data 用换行连接，注释与空块被忽略', () => {
  const p = createSSEParser();
  const evs = p.push(': keep-alive\n\ndata: line1\ndata: line2\n\n:nothing\n\n');
  assertEqual(evs.length, 1);
  assertEqual(evs[0].data, 'line1\nline2');
});

await check('flush 输出缓冲区中剩余的不完整块', () => {
  const p = createSSEParser();
  assertEqual(p.push('data: tail').length, 0);
  const evs = p.flush();
  assertEqual(evs.length, 1);
  assertEqual(evs[0].data, 'tail');
  assertEqual(p.flush().length, 0);
});
