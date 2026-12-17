// 最小 Agent 循环：模型要工具就执行，模型给答案就停止。
// 可用：MockLLM（见「运行」结果中的真实调用）
async function runAgent({ llm, tools, task, maxTurns = 4 }) {
  const messages = [{ role: 'user', content: task }];
  let turns = 0;

  for (let turn = 1; turn <= maxTurns; turn++) {
    turns = turn;
    const res = await llm.chat({ messages, turn });
    messages.push({ role: 'assistant', content: res.content ?? '' });

    // TODO 1：没有 toolCalls 时，返回
    //   { answer: res.content, turns, messages, stopped: 'final' }

    // TODO 2：逐个执行 toolCalls 里的工具，再把观察结果写回 messages：
    //   { role: 'tool', name: call.name, content: JSON.stringify(result) }
    //   工具不存在时，result = { ok: false, error: '未知工具: ' + call.name }
  }

  return { answer: null, turns, messages, stopped: 'max_turns' };
}
