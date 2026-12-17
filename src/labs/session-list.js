// @starter
// 会话列表：搜索、排序与按时间分组，驱动客户端侧边栏。
// filterAndSortSessions(sessions, query = '')
// sessions: [{ id, title, project, updatedAt, pinned = false }]（updatedAt 为毫秒时间戳）
// 规则：
// - query trim 后小写；空 query 保留全部；否则 title 或 project（转小写）包含 query 才保留
// - 排序：pinned 为 true 的在前；同组按 updatedAt 降序；仍相同按 title 字典序升序
// - 返回新数组，不修改入参
//
// groupSessions(sessions, now)
// 规则（假定 sessions 已经排好序；遍历时按原相对顺序放入各桶）：
// - pinned → '置顶'
// - 否则 age = now - updatedAt：
//     age < 24h → '今天'
//     age < 7 * 24h → '最近 7 天'
//     否则 → '更早'
// - 返回仅包含非空分组的数组：[{ label, sessions }]，label 按 ['置顶','今天','最近 7 天','更早'] 顺序
function filterAndSortSessions(sessions, query = '') {
  // TODO
  return [];
}

function groupSessions(sessions, now) {
  // TODO
  return [];
}

// @solution
function filterAndSortSessions(sessions, query = '') {
  const q = String(query ?? '').trim().toLowerCase();
  const list = (sessions ?? []).filter((s) => {
    if (!q) return true;
    return String(s.title ?? '').toLowerCase().includes(q) || String(s.project ?? '').toLowerCase().includes(q);
  });
  return [...list].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return String(a.title ?? '').localeCompare(String(b.title ?? ''));
  });
}

function groupSessions(sessions, now) {
  const order = ['置顶', '今天', '最近 7 天', '更早'];
  const buckets = new Map(order.map((label) => [label, []]));
  const DAY = 24 * 60 * 60 * 1000;
  for (const s of sessions ?? []) {
    let label;
    if (s.pinned) label = '置顶';
    else {
      const age = now - s.updatedAt;
      if (age < DAY) label = '今天';
      else if (age < 7 * DAY) label = '最近 7 天';
      else label = '更早';
    }
    buckets.get(label).push(s);
  }
  return order.filter((label) => buckets.get(label).length > 0).map((label) => ({ label, sessions: buckets.get(label) }));
}

// @tests
const NOW = 1_800_000_000_000;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const list = [
  { id: '1', title: '修复登录并发 Bug', project: 'auth-service', updatedAt: NOW - 2 * HOUR, pinned: false },
  { id: '2', title: '重构支付模块', project: 'pay-core', updatedAt: NOW - 30 * HOUR, pinned: false },
  { id: '3', title: '登录页样式调整', project: 'web-app', updatedAt: NOW - 10 * DAY, pinned: true },
  { id: '4', title: '写周报', project: 'personal', updatedAt: NOW - 3 * DAY, pinned: false },
  { id: '5', title: 'Agent 教程', project: 'xiaohei-class', updatedAt: NOW - 30 * DAY, pinned: false },
];

await check('排序：置顶优先，其余按更新时间降序', () => {
  const r = filterAndSortSessions(list);
  assertEqual(r.map((s) => s.id).join(','), '3,1,2,4,5');
  assertEqual(list[0].id, '1', '不修改入参数组顺序');
});

await check('按标题与项目名搜索，不区分大小写', () => {
  assertEqual(filterAndSortSessions(list, '登录').map((s) => s.id).join(','), '3,1');
  assertEqual(filterAndSortSessions(list, 'PAY').map((s) => s.id).join(','), '2');
  assertEqual(filterAndSortSessions(list, '不存在').length, 0);
  assertEqual(filterAndSortSessions(list, '   ').length, 5);
});

await check('同条件按标题字典序升序', () => {
  const same = [
    { id: 'b', title: 'beta', project: 'p', updatedAt: 100, pinned: false },
    { id: 'a', title: 'alpha', project: 'p', updatedAt: 100, pinned: false },
    { id: 'c', title: 'gamma', project: 'p', updatedAt: 200, pinned: false },
  ];
  assertEqual(filterAndSortSessions(same).map((s) => s.id).join(','), 'c,a,b');
});

await check('按置顶与时间分桶，只返回非空分组', () => {
  const sorted = filterAndSortSessions(list);
  const groups = groupSessions(sorted, NOW);
  assertEqual(groups.map((g) => g.label).join(','), '置顶,今天,最近 7 天,更早');
  assertEqual(groups[0].sessions.map((s) => s.id).join(','), '3');
  assertEqual(groups[1].sessions.map((s) => s.id).join(','), '1');
  assertEqual(groups[2].sessions.map((s) => s.id).join(','), '2,4');
  assertEqual(groups[3].sessions.map((s) => s.id).join(','), '5');
});

await check('空列表与边界时间', () => {
  assertEqual(groupSessions([], NOW).length, 0);
  assertEqual(filterAndSortSessions([], 'x').length, 0);
  const edge = [
    { id: 'a', title: 'a', project: 'p', updatedAt: NOW - DAY, pinned: false },
    { id: 'b', title: 'b', project: 'p', updatedAt: NOW - 7 * DAY, pinned: false },
    { id: 'c', title: 'c', project: 'p', updatedAt: NOW, pinned: false },
  ];
  const g = groupSessions(edge, NOW);
  assertEqual(g.find((x) => x.label === '今天').sessions.map((s) => s.id).join(','), 'c');
  assertEqual(g.find((x) => x.label === '最近 7 天').sessions.map((s) => s.id).join(','), 'a');
  assertEqual(g.find((x) => x.label === '更早').sessions.map((s) => s.id).join(','), 'b');
});
