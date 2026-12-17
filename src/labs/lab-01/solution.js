// 最小 Agent 循环：模型要工具就执行，模型给答案就停止。
async function runAgent({ llm, tools, task, maxTurns = 4 }) {
  const messages = [{ role: 'user', content: task }];
  let turns = 0;

  for (let turn = 1; turn <= maxTurns; turn++) {
    turns = turn;
    const res = await llm.chat({ messages, turn });
    messages.push({ role: 'assistant', content: res.content ?? '' });

    if (!res.toolCalls || res.toolCalls.length === 0) {
      return { answer: res.content, turns, messages, stopped: 'final' };
    }

    for (const call of res.toolCalls) {
      let result;
      if (!tools[call.name]) {
        result = { ok: false, error: '未知工具: ' + call.name };
      } else {
        try {
          result = await tools[call.name](call.args ?? {});
        } catch (err) {
          result = { ok: false, error: err && err.message ? err.message : String(err) };
        }
      }
      messages.push({ role: 'tool', name: call.name, content: JSON.stringify(result) });
    }
  }

  return { answer: null, turns, messages, stopped: 'max_turns' };
}
