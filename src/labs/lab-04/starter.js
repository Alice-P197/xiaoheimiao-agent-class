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

      // TODO 1：生成签名 call.name + ':' + JSON.stringify(args)
      //         若签名已出现，立即返回 { answer: null, turns: turn, stopped: 'stuck', trace }
      //         否则加入 seen

      // TODO 2：未知工具或抛错的工具，统一转成观察对象：
      //         成功 { ok: true, data }，失败 { ok: false, error }

      // TODO 3：记录 trace.push({ turn, name: call.name, args, ok: observation.ok, result: observation })
      //         并把 { role: 'tool', name: call.name, content: JSON.stringify(observation) } 写回 messages
    }
  }

  return { answer: null, turns: maxTurns, stopped: 'max_turns', trace };
}
