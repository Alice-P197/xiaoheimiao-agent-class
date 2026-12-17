// @starter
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

// @solution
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

// @tests
function planReply(text) {
  return '```json\n' + JSON.stringify(text) + '\n```';
}

await check('规划 → 并行分派 → 汇总', async () => {
  const calls = [];
  const workers = {
    market: async (input) => {
      calls.push(['market', input]);
      return '市场规模约 120 亿元';
    },
    pricing: async (input) => {
      calls.push(['pricing', input]);
      return '主力价格带 199–299 元';
    },
  };
  const supervisor = new MockLLM(({ turn }) =>
    turn === 1
      ? { say: planReply({ assignments: [{ worker: 'market', brief: '分析市场规模' }, { worker: 'pricing', brief: '分析定价' }] }) }
      : { say: '综合结论：市场增长稳健，主力价格带集中在中端。' }
  );

  const res = await runOrchestrator('调研智能手表竞品', { supervisor, workers });
  assertEqual(res.findings.length, 2);
  assertEqual(res.findings[0].worker, 'market');
  assertEqual(res.findings[0].result, '市场规模约 120 亿元');
  assertEqual(res.findings[1].worker, 'pricing');
  assert(res.answer.includes('综合结论'), 'answer 应来自 supervisor 的汇总');
  assertEqual(res.skipped.length, 0);
  assertEqual(supervisor.calls, 2);
  assertEqual(calls.length, 2);
});

await check('工作者只拿到 task 与 brief，看不到彼此结果', async () => {
  const seenKeys = [];
  const workers = {
    market: async (input) => {
      seenKeys.push(Object.keys(input).sort().join(','));
      return 'market-done';
    },
    pricing: async (input) => {
      seenKeys.push(Object.keys(input).sort().join(','));
      return 'pricing-done';
    },
  };
  const supervisor = new MockLLM(({ turn }) =>
    turn === 1
      ? { say: JSON.stringify({ assignments: [{ worker: 'market', brief: 'A' }, { worker: 'pricing', brief: 'B' }] }) }
      : { say: 'done' }
  );
  const res = await runOrchestrator('任务', { supervisor, workers });
  assertEqual(res.findings.length, 2);
  assert(seenKeys.every((k) => k === 'brief,task'), '工作者入参只能有 task 与 brief，实际为 ' + seenKeys.join(' / '));
});

await check('不存在的工作者被跳过，且遵守 maxWorkers', async () => {
  const called = [];
  const workers = {
    market: async () => {
      called.push('market');
      return 'M';
    },
    tech: async () => {
      called.push('tech');
      return 'T';
    },
  };
  const supervisor = new MockLLM(({ turn }) =>
    turn === 1
      ? {
          say: JSON.stringify({
            assignments: [
              { worker: 'market', brief: '市场' },
              { worker: 'legal', brief: '法务' },
              { worker: 'tech', brief: '技术' },
              { worker: 'pricing', brief: '定价' },
            ],
          }),
        }
      : { say: '汇总完成' }
  );
  const res = await runOrchestrator('任务', { supervisor, workers, maxWorkers: 2 });
  assertEqual(res.skipped.join(','), 'legal,pricing');
  assertEqual(res.findings.map((f) => f.worker).join(','), 'market,tech');
  assertEqual(called.join(','), 'market,tech');
});

await check('工作者确实并行执行', async () => {
  let started = 0;
  let openGate;
  const gate = new Promise((resolve) => {
    openGate = resolve;
  });
  const makeSlow = (name) => async () => {
    started += 1;
    if (started === 2) {
      openGate();
    } else {
      await Promise.race([
        gate,
        new Promise((_, reject) => setTimeout(() => reject(new Error('worker 未并行执行')), 250)),
      ]);
    }
    return name + '-done';
  };
  const workers = { a: makeSlow('a'), b: makeSlow('b') };
  const supervisor = new MockLLM(({ turn }) =>
    turn === 1
      ? { say: JSON.stringify({ assignments: [{ worker: 'a', brief: 'A' }, { worker: 'b', brief: 'B' }] }) }
      : { say: 'ok' }
  );
  const res = await runOrchestrator('并行测试', { supervisor, workers });
  assertEqual(res.findings.map((f) => f.result).join(','), 'a-done,b-done');
});

await check('汇总消息包含原始任务与研究发现', async () => {
  let synthesisPrompt = '';
  const supervisor = new MockLLM(({ turn, messages }) => {
    if (turn === 1) {
      return { say: JSON.stringify({ assignments: [{ worker: 'market', brief: '看市场规模' }] }) };
    }
    synthesisPrompt = messages[0].content;
    return { say: 'final' };
  });
  const workers = { market: async () => '发现：增速 18%' };
  await runOrchestrator('评估新市场', { supervisor, workers });
  assert(synthesisPrompt.includes('评估新市场'), '汇总消息应包含原始任务');
  assert(synthesisPrompt.includes('增速 18%'), '汇总消息应包含工作者发现');
});
