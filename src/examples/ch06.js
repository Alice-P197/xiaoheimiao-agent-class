function assemble(system, task, evidence, memories, history, budget) {
  let used = system.length + task.length;
  const picked = [];
  const omitted = [];
  const ranked = [...evidence].sort((a, b) => b.score - a.score);
  for (const e of ranked) {
    if (used + e.text.length <= budget) {
      picked.push(e.id);
      used += e.text.length;
    } else {
      omitted.push(e.id);
    }
  }
  const memOk = [];
  for (const m of memories) {
    if (used + m.length <= budget) {
      memOk.push(m);
      used += m.length;
    }
  }
  const keep = new Array(history.length).fill(false);
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (used + history[i].length <= budget) {
      keep[i] = true;
      used += history[i].length;
    }
  }
  return { picked, omitted, memOk, histOk: history.filter((_, i) => keep[i]), used };
}

const evidence = [
  { id: 'e1', text: '甲'.repeat(10), score: 0.5 },
  { id: 'e2', text: '乙'.repeat(20), score: 0.9 },
  { id: 'e3', text: '丙'.repeat(15), score: 0.7 },
];
const r = assemble('规则', '分析退款', evidence, ['偏好简洁', '历史备注'], ['旧一', '旧二二', '最新'], 50);
console.log(`evidence: ${r.picked.join(',')} | omitted: ${r.omitted.join(',')}`);
console.log(`memories: ${r.memOk.length} | history: ${r.histOk.join('|')}`);
console.log(`used: ${r.used}`);
