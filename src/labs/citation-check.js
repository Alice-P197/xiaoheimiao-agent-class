// @starter
// 引用支撑核查器：检查回答中的 [编号] 是否存在于证据中，且证据内容是否真的支撑该句。
// verifyCitations(answer, evidence, { minOverlap = 0.2 } = {})
// evidence: [{ id, text }]
// 返回 { ok, checked, issues }
// - 按句切分 answer（保留句末标点：。！？.!?），只检查含 [id] 标记的句子
// - checked = 含引用的句子数
// - 对每句中每个 [id]：
//   1. 证据中不存在该 id → issue { type: 'missing_source', citation: id, sentence }
//   2. 去掉引用标记后，把句子与证据都做词项集合（英文/数字小写词 + 中文相邻两字 bigram）
//      overlap = 句子词项中出现在证据词项里的比例（0~1）
//      overlap < minOverlap → issue { type: 'unsupported', citation: id, sentence, overlap: Number(overlap.toFixed(2)) }
// - 没有引用的句子跳过；无 issue 时 ok 为 true
// 已提供 tokenize 辅助函数。
function tokenize(text) {
  const lowered = String(text ?? '').toLowerCase();
  const latin = lowered.match(/[a-z0-9]+/g) ?? [];
  const runs = lowered.match(/[\u4e00-\u9fff]+/g) ?? [];
  const grams = [];
  for (const run of runs) {
    if (run.length === 1) grams.push(run);
    for (let i = 0; i < run.length - 1; i++) grams.push(run.slice(i, i + 2));
  }
  return [...new Set([...latin, ...grams])];
}

function verifyCitations(answer, evidence, { minOverlap = 0.2 } = {}) {
  // TODO
  return { ok: false, checked: 0, issues: [{ type: 'not_implemented', citation: '', sentence: '' }] };
}

// @solution
function tokenize(text) {
  const lowered = String(text ?? '').toLowerCase();
  const latin = lowered.match(/[a-z0-9]+/g) ?? [];
  const runs = lowered.match(/[\u4e00-\u9fff]+/g) ?? [];
  const grams = [];
  for (const run of runs) {
    if (run.length === 1) grams.push(run);
    for (let i = 0; i < run.length - 1; i++) grams.push(run.slice(i, i + 2));
  }
  return [...new Set([...latin, ...grams])];
}

function verifyCitations(answer, evidence, { minOverlap = 0.2 } = {}) {
  const byId = new Map((evidence ?? []).map((e) => [String(e.id), e]));
  const sentences = (String(answer ?? '').match(/[^。！？.!?]+[。！？.!?]?/g) ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
  const issues = [];
  let checked = 0;

  for (const sentence of sentences) {
    const ids = [...sentence.matchAll(/\[([\w-]+)\]/g)].map((m) => m[1]);
    if (ids.length === 0) continue;
    checked += 1;
    const clean = sentence.replace(/\[[\w-]+\]/g, ' ');
    const sentTokens = tokenize(clean);
    for (const id of ids) {
      const ev = byId.get(id);
      if (!ev) {
        issues.push({ type: 'missing_source', citation: id, sentence });
        continue;
      }
      const evTokens = new Set(tokenize(ev.text + ' ' + (ev.title ?? '')));
      const overlap = sentTokens.length === 0 ? 0 : sentTokens.filter((t) => evTokens.has(t)).length / sentTokens.length;
      if (overlap < minOverlap) {
        issues.push({ type: 'unsupported', citation: id, sentence, overlap: Number(overlap.toFixed(2)) });
      }
    }
  }
  return { ok: issues.length === 0, checked, issues };
}

// @tests
const evidence = [
  { id: '1', text: '退款到账时间：审核通过后 7 个工作日内原路退回。' },
  { id: '2', text: '发票将在订单完成后 3 个工作日内开具并发送到邮箱。' },
];

await check('引用存在且内容相关时通过', () => {
  const r = verifyCitations('退款将在审核通过后 7 个工作日内原路退回 [1]。', evidence);
  assertEqual(r.ok, true);
  assertEqual(r.checked, 1);
  assertEqual(r.issues.length, 0);
});

await check('引用编号不存在时报告 missing_source', () => {
  const r = verifyCitations('退款将在 7 个工作日内到账 [3]。', evidence);
  assertEqual(r.ok, false);
  assertEqual(r.issues.length, 1);
  assertEqual(r.issues[0].type, 'missing_source');
  assertEqual(r.issues[0].citation, '3');
});

await check('引用存在但不支撑结论时报告 unsupported', () => {
  const r = verifyCitations('平台对所有商品提供终身免费换新服务 [1]。', evidence);
  assertEqual(r.ok, false);
  assertEqual(r.issues[0].type, 'unsupported');
  assertEqual(r.issues[0].citation, '1');
  assert(r.issues[0].overlap < 0.2, 'overlap 应低于阈值');
});

await check('一句多引用逐个核查', () => {
  const r = verifyCitations('发票会在订单完成后 3 个工作日内开具 [2][9]，退款 7 个工作日到账 [1]。', evidence);
  assertEqual(r.checked, 1);
  assertEqual(r.issues.length, 1);
  assertEqual(r.issues[0].type, 'missing_source');
  assertEqual(r.issues[0].citation, '9');
});

await check('无引用句子被跳过', () => {
  const r = verifyCitations('这是一句总结。退款 7 个工作日内原路退回 [1]。', evidence);
  assertEqual(r.checked, 1);
  assertEqual(r.ok, true);
  const none = verifyCitations('没有任何引用。', evidence);
  assertEqual(none.checked, 0);
  assertEqual(none.ok, true);
});
