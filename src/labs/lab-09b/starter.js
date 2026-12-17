// 上下文压缩器：保留锚点、压缩旧消息、守住字符预算。
// messages: [{ role, content, name? }]
// 返回新的消息数组（不要修改入参）
function compactContext(messages, { maxChars = 600, keepRecent = 2 } = {}) {
  // 约定：
  // 1. 所有 system 消息原样保留在最前；第一条 user 消息是“任务锚点”，始终保留
  // 2. 锚点之后的消息里：最后 keepRecent 条作为 recent 保留，其余 older 压成一条摘要：
  //    { role: 'system', content: '【历史摘要】' + 各条形如 '[序号 标签] 前16字…' 用 ' | ' 拼接 }
  //    标签：tool 消息用 'tool:' + name，其余用 role；预览最多 16 个字符，超出加 '…'
  // 3. 总内容字符数（content.length 之和）超过 maxChars 时：
  //    先丢 recent 中最旧的消息（至少保留最近 1 条）；仍超限则截短摘要；
  //    预算连最短摘要都放不下时丢弃摘要
  // 4. 极限情况：system + 锚点 + 最近消息本身就超过 maxChars 时允许超出
  //
  // 返回顺序：[...systems, 锚点?, 摘要?, ...recent]

  return messages ? messages.slice() : [];
}
