// 监督者—工作者编排：先规划，再并行分派，最后汇总。
function parsePlan(text) {
  const cleaned = String(text ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const data = JSON.parse(cleaned);
  return Array.isArray(data.assignments) ? data.assignments : [];
}

async function runOrchestrator(task, { supervisor, workers, maxWorkers = 3 }) {
  const planReply = await supervisor.chat({
    messages: [{ role: 'user', content: task }],
    turn: 1,
  });

  let assignments = [];
  try {
    assignments = parsePlan(planReply.content);
  } catch (err) {
    assignments = [];
  }

  const skipped = [];
  const runnable = [];
  for (const item of assignments) {
    if (workers[item.worker]) runnable.push(item);
    else skipped.push(item.worker);
  }

  const selected = runnable.slice(0, maxWorkers);
  const findings = await Promise.all(
    selected.map(async (item) => {
      const result = await workers[item.worker]({ task, brief: item.brief });
      return { worker: item.worker, brief: item.brief, result };
    })
  );

  const synthesis = await supervisor.chat({
    messages: [
      {
        role: 'user',
        content: '原始任务：' + task + '\n研究发现：' + JSON.stringify(findings),
      },
    ],
    turn: 2,
  });

  return { findings, answer: synthesis.content, skipped };
}
