// @starter
// 命令面板模糊匹配：fuzzyScore(query, target) 与 rankCommands(query, commands)
// 规则（全部不区分大小写）：
// - query 为空 → 返回 0
// - query 的每个字符必须按顺序出现在 target 中（子序列），否则返回 null
// - 计算每个匹配字符的得分：
//     基础 +10
//     与前一个匹配字符在 target 中相邻（index === prev + 1）→ 再 +15
//     位于开头，或前一个字符属于分隔符集合 [' ', '-', '_', '/', '.'] → 再 +20
//   （同一个字符可同时获得相邻与边界加分）
// - 贪心从左到右匹配第一个能匹配的位置（实现简单、结果确定）
// rankCommands(query, commands)：
// - commands: [{ name, description? }]
// - 对每个命令用 name 计算 fuzzyScore；分数为 null 的过滤掉
// - 按分数降序；同分按 name 字典序升序；返回新数组，元素为 { ...command, score }
// - 空 query 时所有命令 score 为 0，并按 name 排序
function fuzzyScore(query, target) {
  // TODO
  return null;
}

function rankCommands(query, commands) {
  // TODO
  return [];
}

// @solution
const SEPARATORS = new Set([' ', '-', '_', '/', '.']);

function fuzzyScore(query, target) {
  const q = String(query ?? '').toLowerCase();
  const t = String(target ?? '').toLowerCase();
  if (q.length === 0) return 0;
  let score = 0;
  let from = 0;
  let prev = -2;
  for (const ch of q) {
    const idx = t.indexOf(ch, from);
    if (idx === -1) return null;
    score += 10;
    if (idx === prev + 1) score += 15;
    if (idx === 0 || SEPARATORS.has(t[idx - 1])) score += 20;
    prev = idx;
    from = idx + 1;
  }
  return score;
}

function rankCommands(query, commands) {
  const list = Array.isArray(commands) ? commands : [];
  const q = String(query ?? '').trim();
  const out = [];
  for (const cmd of list) {
    const score = q === '' ? 0 : fuzzyScore(q, cmd.name);
    if (score !== null) out.push({ ...cmd, score });
  }
  out.sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name)));
  return out;
}

// @tests
await check('空查询返回 0，不匹配返回 null', () => {
  assertEqual(fuzzyScore('', 'new-session'), 0);
  assertEqual(fuzzyScore('xyz', 'new-session'), null);
  assertEqual(fuzzyScore('snn', 'session'), null);
});

await check('子序列匹配且不区分大小写', () => {
  assert(fuzzyScore('ns', 'New-Session') !== null, 'ns 应匹配 New-Session');
  assert(fuzzyScore('NS', 'new-session') !== null, '大写查询应匹配');
  const exact = fuzzyScore('new', 'new-session');
  assert(Number.isInteger(exact) && exact > 0, '分数应为正整数');
});

await check('连续匹配与边界匹配得分更高', () => {
  const consecutive = fuzzyScore('ses', 'session');
  const scattered = fuzzyScore('ses', 'sxxexxs');
  assert(consecutive > scattered, '连续匹配应高于分散匹配');
  const boundary = fuzzyScore('ns', 'new-session');
  const inside = fuzzyScore('ns', 'animals');
  assert(boundary > inside, '词边界匹配应高于词内匹配');
});

await check('精确分数符合计分规则', () => {
  // 'ns' 在 'new-session'：n 在 index0：10 + 20(边界) = 30；s 在 index4：前一个是 '-' → 10 + 20 = 30；不相邻
  assertEqual(fuzzyScore('ns', 'new-session'), 60);
  // 'se' 在 'session'：s index0：10+20=30；e index1：10+15(相邻)=25；共 55
  assertEqual(fuzzyScore('se', 'session'), 55);
});

await check('rankCommands 过滤、排序并为同分按名称排序', () => {
  const commands = [
    { name: 'session-list', description: '列出会话' },
    { name: 'send', description: '发送' },
    { name: 'new', description: '新建' },
    { name: 'help', description: '帮助' },
  ];
  const r = rankCommands('s', commands);
  assertEqual(r.every((c) => typeof c.score === 'number'), true);
  assert(!r.some((c) => c.name === 'help'), '不匹配的命令应被过滤');
  assertEqual(r[0].name, 'send', '边界匹配的 send 应排第一');
  for (let i = 1; i < r.length; i++) {
    assert(r[i - 1].score > r[i].score || (r[i - 1].score === r[i].score && r[i - 1].name.localeCompare(r[i].name) <= 0), '应按分数降序、名称升序');
  }
});

await check('空查询返回全部命令并按名称排序', () => {
  const r = rankCommands('', [{ name: 'zeta' }, { name: 'alpha' }, { name: 'mid' }]);
  assertEqual(r.map((c) => c.name).join(','), 'alpha,mid,zeta');
  assert(r.every((c) => c.score === 0), '空查询分数应为 0');
  assertEqual(rankCommands('   ', [{ name: 'a' }]).length, 1);
});
