// @starter
// 证据表合并器：合并多个 Worker 返回的证据，去重并标记数值冲突。
// mergeEvidence(batches)
// batches: Array<Array<{ source, url, metric, value, worker? }>>
// 返回 { evidence, duplicates, conflicts }
// 规则：
// - 按批次顺序展平；不改动入参
// - 去重键：规范化 URL（trim → 小写 → 去掉末尾所有 '/'）+ '|' + metric + '|' + String(value)
//   重复项不进入 evidence，duplicates 计数 +1（保留第一次出现的那条）
// - 按 metric 分组：同一 metric 下出现超过一个不同的 value（按 String(value) 去重）时，
//   记入 conflicts：[{ metric, values: [{ value, source, url }] }]，values 按首次出现顺序、每个 value 只保留首次出现的条目
// - conflicts 按 metric 字母序排序
function mergeEvidence(batches) {
  // TODO
  return { evidence: [], duplicates: 0, conflicts: [] };
}

// @solution
function mergeEvidence(batches) {
  const seen = new Set();
  const evidence = [];
  let duplicates = 0;
  for (const batch of batches ?? []) {
    for (const item of batch ?? []) {
      const url = String(item.url ?? '').trim().toLowerCase().replace(/\/+$/, '');
      const key = url + '|' + item.metric + '|' + String(item.value);
      if (seen.has(key)) {
        duplicates += 1;
        continue;
      }
      seen.add(key);
      evidence.push({ ...item });
    }
  }

  const byMetric = new Map();
  for (const item of evidence) {
    if (!byMetric.has(item.metric)) byMetric.set(item.metric, new Map());
    const values = byMetric.get(item.metric);
    const vk = String(item.value);
    if (!values.has(vk)) values.set(vk, { value: item.value, source: item.source, url: item.url });
  }
  const conflicts = [];
  for (const [metric, values] of byMetric.entries()) {
    if (values.size > 1) conflicts.push({ metric, values: [...values.values()] });
  }
  conflicts.sort((a, b) => a.metric.localeCompare(b.metric));
  return { evidence, duplicates, conflicts };
}

// @tests
const batchA = [
  { source: '甲报告', url: 'https://example.com/market/', metric: '市场规模', value: 120 },
  { source: '甲报告', url: 'https://example.com/price', metric: '主力价格', value: 199 },
];
const batchB = [
  { source: '乙报告', url: 'https://EXAMPLE.com/market', metric: '市场规模', value: 120 },
  { source: '乙报告', url: 'https://example.com/price', metric: '主力价格', value: 249 },
  { source: '乙报告', url: 'https://example.com/share', metric: '市场份额', value: 18 },
];

await check('合并多个批次并按规范化 URL 去重', () => {
  const r = mergeEvidence([batchA, batchB]);
  assertEqual(r.evidence.length, 4);
  assertEqual(r.duplicates, 1);
  assertEqual(r.evidence[0].source, '甲报告'); // 保留首次出现
});

await check('同一指标出现不同数值时记录冲突', () => {
  const r = mergeEvidence([batchA, batchB]);
  assertEqual(r.conflicts.length, 1);
  assertEqual(r.conflicts[0].metric, '主力价格');
  assertEqual(r.conflicts[0].values.length, 2);
  assertEqual(r.conflicts[0].values[0].value, 199);
  assertEqual(r.conflicts[0].values[1].source, '乙报告');
});

await check('相同指标相同数值不算冲突', () => {
  const r = mergeEvidence([[{ source: 'a', url: 'https://x.com/1', metric: 'M', value: 1 }], [{ source: 'b', url: 'https://x.com/2', metric: 'M', value: 1 }]]);
  assertEqual(r.evidence.length, 2);
  assertEqual(r.conflicts.length, 0);
});

await check('多个冲突按指标名排序且每个数值只保留首次条目', () => {
  const r = mergeEvidence([
    [
      { source: 'a', url: 'https://a.com/1', metric: 'B指标', value: 1 },
      { source: 'a', url: 'https://a.com/2', metric: 'A指标', value: 'x' },
    ],
    [
      { source: 'b', url: 'https://b.com/1', metric: 'B指标', value: 2 },
      { source: 'c', url: 'https://c.com/1', metric: 'B指标', value: 2 },
      { source: 'b', url: 'https://b.com/2', metric: 'A指标', value: 'y' },
    ],
  ]);
  assertEqual(r.conflicts.map((c) => c.metric).join(','), 'A指标,B指标');
  const b = r.conflicts.find((c) => c.metric === 'B指标');
  assertEqual(b.values.length, 2);
  assertEqual(b.values[1].source, 'b');
});

await check('空输入与不修改入参', () => {
  const snapshot = JSON.stringify([batchA, batchB]);
  const r = mergeEvidence([]);
  assertEqual(r.evidence.length, 0);
  assertEqual(r.duplicates, 0);
  assertEqual(r.conflicts.length, 0);
  mergeEvidence([batchA, batchB]);
  assertEqual(JSON.stringify([batchA, batchB]), snapshot);
});
