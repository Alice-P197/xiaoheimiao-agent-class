// @starter
// ReAct 文本轨迹解析器：从经典 Thought / Action / Action Input / Final Answer 文本中提取结构化步骤。
// parseReAct(text) 返回 { steps: [{ thought, action, actionInput }], finalAnswer }
// 规则：
// - 按行解析；字段行以 'Thought:'、'Action:'、'Action Input:'、'Final Answer:' 开头（冒号后去空白）
// - 遇到 'Action:' 后，收集紧随的 'Action Input:'；一个 Thought + Action + Action Input 组成一个 step
// - 'Observation:' 行忽略（它来自环境，不属于模型输出）
// - 'Action Input:' 若能被 JSON.parse 解析则保留解析后的值，否则保留去掉首尾空白的字符串
// - 遇到 'Final Answer:' 后，其后的所有非空行拼成 finalAnswer（用 \n 连接），并结束解析
// - 没有 Final Answer 时 finalAnswer 为 null；空文本返回 { steps: [], finalAnswer: null }
function parseReAct(text) {
  // TODO
  return { steps: [], finalAnswer: null };
}

// @solution
function parseReAct(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const steps = [];
  let current = null;
  let finalAnswer = null;

  const field = (line, name) => {
    const m = line.match(new RegExp('^\\s*' + name + ':\\s*(.*)$'));
    return m ? m[1].trim() : null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fa = field(line, 'Final Answer');
    if (fa !== null) {
      const rest = [fa];
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trim()) rest.push(lines[j].trim());
      }
      finalAnswer = rest.join('\n').trim();
      break;
    }
    const thought = field(line, 'Thought');
    if (thought !== null) {
      current = { thought, action: null, actionInput: null };
      continue;
    }
    const action = field(line, 'Action');
    if (action !== null) {
      if (!current) current = { thought: '', action: null, actionInput: null };
      current.action = action;
      continue;
    }
    const input = field(line, 'Action Input');
    if (input !== null && current && current.action !== null) {
      let value = input;
      try {
        value = JSON.parse(input);
      } catch (err) {
        value = input;
      }
      steps.push({ thought: current.thought, action: current.action, actionInput: value });
      current = null;
    }
  }
  return { steps, finalAnswer };
}

// @tests
await check('单步 ReAct 轨迹与最终回答', () => {
  const text = [
    'Thought: 需要先查询订单状态',
    'Action: lookup_order',
    'Action Input: {"id":"A-1042"}',
    'Observation: {"status":"delivered"}',
    'Thought: 信息足够了',
    'Final Answer: 订单已签收，可以申请退款。',
  ].join('\n');
  const r = parseReAct(text);
  assertEqual(r.steps.length, 1);
  assertEqual(r.steps[0].thought, '需要先查询订单状态');
  assertEqual(r.steps[0].action, 'lookup_order');
  assertEqual(r.steps[0].actionInput.id, 'A-1042');
  assertEqual(r.finalAnswer, '订单已签收，可以申请退款。');
});

await check('多步轨迹保持顺序', () => {
  const text = [
    'Thought: 先查订单',
    'Action: lookup_order',
    'Action Input: {"id":"A-1"}',
    'Observation: ok',
    'Thought: 再查政策',
    'Action: check_policy',
    'Action Input: {"category":"数码"}',
    'Observation: ok',
    'Final Answer: 符合条件',
  ].join('\n');
  const r = parseReAct(text);
  assertEqual(r.steps.length, 2);
  assertEqual(r.steps[1].action, 'check_policy');
  assertEqual(r.steps[1].actionInput.category, '数码');
  assertEqual(r.finalAnswer, '符合条件');
});

await check('非 JSON 的 Action Input 保留字符串', () => {
  const r = parseReAct('Thought: 搜索\nAction: web_search\nAction Input: 小黑喵 Agent 教程\nObservation: ...\nFinal Answer: 找到了');
  assertEqual(r.steps[0].actionInput, '小黑喵 Agent 教程');
  assertEqual(r.finalAnswer, '找到了');
});

await check('Final Answer 支持多行', () => {
  const r = parseReAct('Final Answer: 第一行\n第二行\n\n第三行');
  assertEqual(r.finalAnswer, '第一行\n第二行\n第三行');
  assertEqual(r.steps.length, 0);
});

await check('缺少 Final Answer 时返回 null', () => {
  const r = parseReAct('Thought: 查\nAction: search\nAction Input: {"q":"x"}');
  assertEqual(r.steps.length, 1);
  assertEqual(r.finalAnswer, null);
});

await check('空文本与无结构文本', () => {
  assertEqual(JSON.stringify(parseReAct('')), JSON.stringify({ steps: [], finalAnswer: null }));
  assertEqual(JSON.stringify(parseReAct('   \n  ')), JSON.stringify({ steps: [], finalAnswer: null }));
});
