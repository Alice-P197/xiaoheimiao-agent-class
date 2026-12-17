// 监督者—工作者编排：先规划，再并行分派，最后汇总。
// workers: { [name]: async ({ task, brief }) => string }
async function runOrchestrator(task, { supervisor, workers, maxWorkers = 3 }) {
  // TODO 1：让 supervisor 规划（turn: 1）
  //   const planReply = await supervisor.chat({ messages: [{ role: 'user', content: task }], turn: 1 });
  //   解析 planReply.content 里的 JSON（允许 ```json 围栏）：{ assignments: [{ worker, brief }] }

  // TODO 2：过滤掉 workers 中不存在的 worker，名字按原顺序放进 skipped
  //   再从剩余任务里取前 maxWorkers 个

  // TODO 3：用 Promise.all 并行执行：
  //   const result = await workers[item.worker]({ task, brief: item.brief });
  //   findings 顺序与分派顺序一致，元素为 { worker, brief, result }

  // TODO 4：让 supervisor 汇总（turn: 2），messages 为一条 user 消息，内容同时包含
  //   '原始任务：' + task 和 '研究发现：' + JSON.stringify(findings)

  // TODO 5：返回 { findings, answer: synthesis.content, skipped }
  return { findings: [], answer: '', skipped: [] };
}
