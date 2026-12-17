// @starter
// 聊天模板拼装器：把消息数组渲染成 ChatML 风格文本。
// 规则：
// 1. 每条消息渲染为 `<|im_start|>${role}\n${body}<|im_end|>\n`
// 2. 若首条消息不是 system 且提供了 defaultSystem，则在最前插入 system 消息
// 3. 若 tools 非空，在 system 消息之后插入一个 system 块：
//    `# Tools\n- name: description`（每个工具一行，无 description 时只写 name）
// 4. tool 消息的 body 为 `name=${name}\n${content}`（无 name 时只写 content）
// 5. assistant 消息若有 toolCalls 数组（{name,args}），在 content 之后逐行追加
//    `<tool_call>{"name":...,"args":...}</tool_call>`（多个用 \n 连接；content 为空则不留前导空行）
// 6. addGenerationPrompt 为 true（默认）时，末尾追加 `<|im_start|>assistant\n`
// 7. 未知 role 抛出 Error('未知角色: ' + role)
function renderChatTemplate(messages, { tools = [], addGenerationPrompt = true, defaultSystem } = {}) {
  // TODO
  return '';
}

// @solution
function renderBlock(role, body) {
  return `<|im_start|>${role}\n${body}<|im_end|>\n`;
}

function renderChatTemplate(messages, { tools = [], addGenerationPrompt = true, defaultSystem } = {}) {
  const allowed = new Set(['system', 'user', 'assistant', 'tool']);
  const list = (messages ?? []).map((m) => {
    if (!allowed.has(m.role)) throw new Error('未知角色: ' + m.role);
    return { ...m };
  });
  if (defaultSystem && (list.length === 0 || list[0].role !== 'system')) {
    list.unshift({ role: 'system', content: defaultSystem });
  }

  let out = '';
  let toolsInjected = false;
  const toolBlock = tools.length
    ? renderBlock(
        'system',
        '# Tools\n' + tools.map((t) => (t.description ? `- ${t.name}: ${t.description}` : `- ${t.name}`)).join('\n')
      )
    : '';

  for (const m of list) {
    let body = m.content ?? '';
    if (m.role === 'tool' && m.name) body = `name=${m.name}\n${body}`;
    if (m.role === 'assistant' && Array.isArray(m.toolCalls) && m.toolCalls.length > 0) {
      const calls = m.toolCalls
        .map((c) => `<tool_call>${JSON.stringify({ name: c.name, args: c.args ?? {} })}</tool_call>`)
        .join('\n');
      body = body ? body + '\n' + calls : calls;
    }
    out += renderBlock(m.role, body);
    if (!toolsInjected && toolBlock && (m.role === 'system' || !list.some((x) => x.role === 'system'))) {
      out += toolBlock;
      toolsInjected = true;
    }
  }
  if (toolBlock && !toolsInjected) out += toolBlock;

  if (addGenerationPrompt) out += '<|im_start|>assistant\n';
  return out;
}

// @tests
await check('基础消息渲染与生成提示', () => {
  const s = renderChatTemplate([
    { role: 'system', content: '你是助手' },
    { role: 'user', content: '你好' },
  ]);
  assertEqual(s, '<|im_start|>system\n你是助手<|im_end|>\n<|im_start|>user\n你好<|im_end|>\n<|im_start|>assistant\n');
});

await check('缺少 system 时注入 defaultSystem', () => {
  const s = renderChatTemplate([{ role: 'user', content: '嗨' }], { defaultSystem: '默认规则', addGenerationPrompt: false });
  assert(s.startsWith('<|im_start|>system\n默认规则<|im_end|>\n<|im_start|>user\n嗨<|im_end|>\n'), '应以注入的 system 开头');
});

await check('tools 块紧随 system 之后且只出现一次', () => {
  const s = renderChatTemplate(
    [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }],
    { tools: [{ name: 'search', description: '检索' }, { name: 'calc' }], addGenerationPrompt: false }
  );
  const expected =
    '<|im_start|>system\nS<|im_end|>\n<|im_start|>system\n# Tools\n- search: 检索\n- calc<|im_end|>\n<|im_start|>user\nU<|im_end|>\n';
  assertEqual(s, expected);
});

await check('工具消息与 assistant toolCalls 渲染', () => {
  const s = renderChatTemplate(
    [
      { role: 'user', content: '查订单' },
      { role: 'assistant', content: '', toolCalls: [{ name: 'lookup', args: { id: 'A-1' } }, { name: 'policy', args: {} }] },
      { role: 'tool', name: 'lookup', content: '{"ok":true}' },
    ],
    { addGenerationPrompt: false }
  );
  assert(s.includes('<|im_start|>assistant\n<tool_call>{"name":"lookup","args":{"id":"A-1"}}</tool_call>\n<tool_call>{"name":"policy","args":{}}</tool_call><|im_end|>\n'), 'assistant 工具调用格式正确');
  assert(s.includes('<|im_start|>tool\nname=lookup\n{"ok":true}<|im_end|>\n'), 'tool 消息应带 name=');
});

await check('assistant 同时有 content 与 toolCalls 时用换行分隔', () => {
  const s = renderChatTemplate(
    [{ role: 'assistant', content: '我先查一下', toolCalls: [{ name: 'lookup', args: {} }] }],
    { addGenerationPrompt: false }
  );
  assert(s.includes('我先查一下\n<tool_call>{"name":"lookup","args":{}}</tool_call><|im_end|>'), 'content 与调用之间应有换行');
});

await check('未知角色抛出错误', () => {
  let err = null;
  try {
    renderChatTemplate([{ role: 'developer', content: 'x' }]);
  } catch (e) {
    err = e;
  }
  assert(err && err.message.includes('未知角色'), '应抛出未知角色错误');
});
