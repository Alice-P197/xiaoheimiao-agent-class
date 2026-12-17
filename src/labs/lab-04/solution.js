// 带护栏的循环：会结束、会记录、不会被坏工具拖垮。
async function runGuardedAgent({ llm, tools, task, maxTurns = 6 }) {
  const messages = [{ role: 'user', content: task }];
  const seen = new Set();
  const trace = [];

  for (let turn = 1; turn <= maxTurns; turn++) {
    const res = await llm.chat({ messages, turn });
    messages.push({ role: 'assistant', content: res.content ?? '' });

    if (!res.toolCalls || res.toolCalls.length === 0) {
      return { answer: res.content, turns: turn, stopped: 'final', trace };
    }

    for (const call of res.toolCalls) {
      const args = call.args ?? {};
      const signature = call.name + ':' + JSON.stringify(args);
      if (seen.has(signature)) {
        return { answer: null, turns: turn, stopped: 'stuck', trace };
      }
      seen.add(signature);

      let observation;
      if (!tools[call.name]) {
        observation = { ok: false, error: '未知工具: ' + call.name };
      } else {
        try {
          observation = { ok: true, data: await tools[call.name](args) };
        } catch (err) {
          observation = { ok: false, error: err && err.message ? err.message : String(err) };
        }
      }

      trace.push({ turn, name: call.name, args, ok: observation.ok, result: observation });
      messages.push({ role: 'tool', name: call.name, content: JSON.stringify(observation) });
    }
  }

  return { answer: null, turns: maxTurns, stopped: 'max_turns', trace };
}
