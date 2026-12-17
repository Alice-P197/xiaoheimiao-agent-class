const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function marketWorker() {
  await delay(20);
  return { worker: 'market', text: '市场规模 120 亿' };
}

async function pricingWorker() {
  await delay(10);
  return { worker: 'pricing', text: '主力价格 199-299 元' };
}

function mergeEvidence(items) {
  const seen = new Set();
  const unique = [];
  let duplicates = 0;
  for (const it of items) {
    const key = `${it.metric}|${String(it.value)}|${it.url.replace(/\/+$/, '').toLowerCase()}`;
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    unique.push(it);
  }
  const groups = new Map();
  for (const it of unique) {
    if (!groups.has(it.metric)) groups.set(it.metric, new Map());
    const vals = groups.get(it.metric);
    const k = String(it.value);
    if (!vals.has(k)) vals.set(k, it.value);
  }
  const conflicts = {};
  for (const [metric, vals] of groups) if (vals.size > 1) conflicts[metric] = [...vals.values()];
  return { duplicates, conflicts };
}

async function main() {
  const findings = await Promise.all([marketWorker(), pricingWorker()]);
  console.log('findings:', findings.map((f) => `${f.worker}=${f.text}`).join(' | '));
  const items = [
    { metric: '主力价格', value: 199, url: 'https://example.com/p' },
    { metric: '主力价格', value: 199, url: 'https://EXAMPLE.com/p/' },
    { metric: '主力价格', value: 249, url: 'https://example.com/q' },
  ];
  const { duplicates, conflicts } = mergeEvidence(items);
  const detail = Object.entries(conflicts).map(([m, vals]) => `${m} -> ${vals.join(', ')}`).join('; ');
  console.log(`duplicates: ${duplicates} | conflicts: ${detail}`);
}

main();
