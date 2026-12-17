// 上下文压缩器：保留锚点、压缩旧消息、守住字符预算。
function compactContext(messages, { maxChars = 600, keepRecent = 2 } = {}) {
  if (!Array.isArray(messages) || messages.length === 0) return [];

  const systems = messages.filter((m) => m.role === 'system').map((m) => ({ ...m }));
  const convo = messages.filter((m) => m.role !== 'system');
  const anchorIndex = convo.findIndex((m) => m.role === 'user');
  const anchor = anchorIndex >= 0 ? { ...convo[anchorIndex] } : null;
  const tail = convo.slice(anchorIndex >= 0 ? anchorIndex + 1 : 0);
  const fixed = anchor ? [...systems, anchor] : [...systems];

  const keepCount = Math.max(0, Math.min(keepRecent, tail.length));
  let recent = tail.slice(tail.length - keepCount).map((m) => ({ ...m }));
  const older = tail.slice(0, tail.length - keepCount);

  let summary = null;
  if (older.length > 0) {
    const parts = older.map((m, i) => {
      const label = m.role === 'tool' && m.name ? 'tool:' + m.name : m.role;
      const flat = String(m.content ?? '').replace(/\s+/g, ' ').trim();
      const preview = flat.length > 16 ? flat.slice(0, 16) + '…' : flat;
      return '[' + (i + 1) + ' ' + label + '] ' + preview;
    });
    summary = { role: 'system', content: '【历史摘要】' + parts.join(' | ') };
  }

  const countChars = (list) => list.reduce((sum, m) => sum + String(m.content ?? '').length, 0);
  const build = () => [...fixed, ...(summary ? [summary] : []), ...recent];

  while (recent.length > 1 && countChars(build()) > maxChars) {
    recent = recent.slice(1);
  }

  if (summary && countChars(build()) > maxChars) {
    const base = countChars(fixed) + countChars(recent);
    const budget = maxChars - base;
    const minSummary = '【历史摘要】' + '（已省略）';
    if (budget < minSummary.length) {
      summary = null;
    } else {
      const maxLen = Math.min(summary.content.length, budget);
      summary = { ...summary, content: summary.content.slice(0, maxLen) };
    }
    while (recent.length > 1 && countChars(build()) > maxChars) {
      recent = recent.slice(1);
    }
  }

  return build();
}
