// @starter
// 多 MCP 服务器的工具注册表：命名空间隔离、冲突检测与共享名统计。
// buildToolRegistry(servers)
// servers: [{ name, tools: [{ name, description?, inputSchema? }] }]
// 返回 { tools, byName, sharedNames }
// 规则：
// - 服务器名必须匹配 /^[a-zA-Z0-9_-]+$/，否则 throw Error('服务器名不合法: ' + name)
// - 服务器名重复 → throw Error('重复的服务器: ' + name)
// - 同一服务器内工具名重复 → throw Error(`服务器 ${server} 内工具重名: ${tool}`)
// - 限定名 qualifiedName = `${server}__${toolName}`（MCP 风格）
// - tools 为数组，元素 { qualifiedName, server, name, description, inputSchema }，顺序按服务器输入顺序、再按工具顺序
//   description 缺省 ''，inputSchema 缺省 { type: 'object' }
// - byName：{ [qualifiedName]: 该元素 }
// - sharedNames：在超过一个服务器中出现的“原始工具名”，去重并按字母序排序
function buildToolRegistry(servers) {
  // TODO
  return { tools: [], byName: {}, sharedNames: [] };
}

// @solution
function buildToolRegistry(servers) {
  const seenServers = new Set();
  const tools = [];
  const byName = {};
  const nameServers = new Map();

  for (const server of servers ?? []) {
    if (!/^[a-zA-Z0-9_-]+$/.test(server.name ?? '')) throw new Error('服务器名不合法: ' + server.name);
    if (seenServers.has(server.name)) throw new Error('重复的服务器: ' + server.name);
    seenServers.add(server.name);

    const seenTools = new Set();
    for (const tool of server.tools ?? []) {
      if (seenTools.has(tool.name)) throw new Error(`服务器 ${server.name} 内工具重名: ${tool.name}`);
      seenTools.add(tool.name);
      const entry = {
        qualifiedName: `${server.name}__${tool.name}`,
        server: server.name,
        name: tool.name,
        description: tool.description ?? '',
        inputSchema: tool.inputSchema ?? { type: 'object' },
      };
      tools.push(entry);
      byName[entry.qualifiedName] = entry;
      if (!nameServers.has(tool.name)) nameServers.set(tool.name, new Set());
      nameServers.get(tool.name).add(server.name);
    }
  }
  const sharedNames = [...nameServers.entries()]
    .filter(([, set]) => set.size > 1)
    .map(([name]) => name)
    .sort((a, b) => a.localeCompare(b));
  return { tools, byName, sharedNames };
}

// @tests
await check('为工具生成命名空间并建立索引', () => {
  const reg = buildToolRegistry([
    { name: 'fs', tools: [{ name: 'read_file', description: '读文件' }, { name: 'write_file' }] },
    { name: 'web', tools: [{ name: 'search', inputSchema: { type: 'object', properties: { q: { type: 'string' } } } }] },
  ]);
  assertEqual(reg.tools.length, 3);
  assertEqual(reg.tools[0].qualifiedName, 'fs__read_file');
  assertEqual(reg.byName['web__search'].server, 'web');
  assertEqual(reg.byName['fs__write_file'].description, '');
  assertEqual(JSON.stringify(reg.byName['fs__write_file'].inputSchema), JSON.stringify({ type: 'object' }));
  assertEqual(reg.sharedNames.length, 0);
});

await check('不同服务器允许同名工具，并记入 sharedNames', () => {
  const reg = buildToolRegistry([
    { name: 'local', tools: [{ name: 'search' }, { name: 'read' }] },
    { name: 'remote', tools: [{ name: 'search' }, { name: 'fetch' }] },
  ]);
  assertEqual(reg.tools.length, 4);
  assert(reg.byName['local__search'] && reg.byName['remote__search'], '两个限定名都应存在');
  assertEqual(reg.sharedNames.join(','), 'search');
});

await check('sharedNames 去重并排序', () => {
  const reg = buildToolRegistry([
    { name: 'a', tools: [{ name: 'run' }, { name: 'fetch' }] },
    { name: 'b', tools: [{ name: 'run' }, { name: 'fetch' }] },
    { name: 'c', tools: [{ name: 'run' }] },
  ]);
  assertEqual(reg.sharedNames.join(','), 'fetch,run');
});

await check('重复服务器名与非法服务器名抛错', () => {
  let e1 = null;
  try {
    buildToolRegistry([{ name: 'fs', tools: [] }, { name: 'fs', tools: [] }]);
  } catch (e) {
    e1 = e;
  }
  assert(e1 && e1.message.includes('重复的服务器'), '应拒绝重复服务器');
  let e2 = null;
  try {
    buildToolRegistry([{ name: 'bad name', tools: [] }]);
  } catch (e) {
    e2 = e;
  }
  assert(e2 && e2.message.includes('不合法'), '应拒绝非法服务器名');
});

await check('同一服务器内工具重名抛错', () => {
  let err = null;
  try {
    buildToolRegistry([{ name: 'fs', tools: [{ name: 'read' }, { name: 'read' }] }]);
  } catch (e) {
    err = e;
  }
  assert(err && err.message.includes('fs') && err.message.includes('read'), '错误应包含服务器与工具名');
});

await check('空输入返回空注册表', () => {
  const reg = buildToolRegistry([]);
  assertEqual(reg.tools.length, 0);
  assertEqual(JSON.stringify(reg.byName), '{}');
  assertEqual(reg.sharedNames.length, 0);
});
