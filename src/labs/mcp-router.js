// @starter
// MCP JSON-RPC 2.0 路由器（简化版）：处理初始化、工具发现与调用。
// createMcpRouter(server) → { handle(message) }
// server: { name?, version?, tools: [{ name, description, inputSchema, handler }], resources?: [{ uri, name, reader }] }
// 入参 message: { jsonrpc, id?, method, params? }
// 规则：
// - jsonrpc 不是 '2.0' 或缺少 method → 返回 { jsonrpc: '2.0', id: message.id ?? null, error: { code: -32600, message: 'Invalid Request' } }
// - 没有 id 字段（通知）→ 返回 null（不响应）
// - method 未知 → error { code: -32601, message: 'Method not found: ' + method }
// - initialize → result { protocolVersion: params.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name, version } }
// - tools/list → result { tools: [{ name, description, inputSchema }] }
// - tools/call（params: { name, arguments }）：
//     工具不存在 → error { code: -32602, message: '未知工具: ' + name }
//     handler 正常返回 → result { content: [{ type: 'text', text: 字符串原样 / 其余 JSON.stringify }], isError: false }
//     handler 抛错 → result { content: [{ type: 'text', text: err.message }], isError: true }
// - resources/list → result { resources: [{ uri, name }] }
// - resources/read（params: { uri }）：不存在 → -32602 '未知资源: ' + uri；存在 → result { contents: [{ uri, text }] }
// 除通知外，响应都带 jsonrpc: '2.0' 与相同的 id。
function createMcpRouter(server) {
  // TODO
  return {
    handle(message) {
      return { jsonrpc: '2.0', id: message?.id ?? null, error: { code: -32601, message: '尚未实现' } };
    },
  };
}

// @solution
function createMcpRouter(server = {}) {
  const tools = server.tools ?? [];
  const resources = server.resources ?? [];
  const ok = (id, result) => ({ jsonrpc: '2.0', id, result });
  const fail = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

  return {
    async handle(message) {
      if (!message || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
        return fail(message && message.id !== undefined ? message.id : null, -32600, 'Invalid Request');
      }
      if (!('id' in message)) return null;
      const { id, method } = message;
      const params = message.params ?? {};

      if (method === 'initialize') {
        return ok(id, {
          protocolVersion: params.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: server.name ?? 'mock-server', version: server.version ?? '1.0.0' },
        });
      }
      if (method === 'tools/list') {
        return ok(id, { tools: tools.map((t) => ({ name: t.name, description: t.description ?? '', inputSchema: t.inputSchema ?? { type: 'object' } })) });
      }
      if (method === 'tools/call') {
        const tool = tools.find((t) => t.name === params.name);
        if (!tool) return fail(id, -32602, '未知工具: ' + params.name);
        try {
          const out = await tool.handler(params.arguments ?? {});
          return ok(id, { content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out) }], isError: false });
        } catch (err) {
          return ok(id, { content: [{ type: 'text', text: err && err.message ? err.message : String(err) }], isError: true });
        }
      }
      if (method === 'resources/list') {
        return ok(id, { resources: resources.map((r) => ({ uri: r.uri, name: r.name ?? r.uri })) });
      }
      if (method === 'resources/read') {
        const res = resources.find((r) => r.uri === params.uri);
        if (!res) return fail(id, -32602, '未知资源: ' + params.uri);
        const text = await res.reader();
        return ok(id, { contents: [{ uri: res.uri, text: typeof text === 'string' ? text : JSON.stringify(text) }] });
      }
      return fail(id, -32601, 'Method not found: ' + method);
    },
  };
}

// @tests
const server = {
  name: 'demo',
  version: '2.0.0',
  tools: [
    { name: 'add', description: '两数相加', inputSchema: { type: 'object' }, handler: async ({ a, b }) => a + b },
    { name: 'order', handler: async ({ id }) => ({ id, status: 'paid' }) },
    { name: 'boom', handler: async () => { throw new Error('工具内部错误'); } },
  ],
  resources: [{ uri: 'doc://policy', name: '退款政策', reader: async () => '七天无理由' }],
};
const router = createMcpRouter(server);

await check('initialize 返回协议版本与服务器信息', async () => {
  const r = await router.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
  assertEqual(r.id, 1);
  assertEqual(r.result.protocolVersion, '2025-03-26');
  assertEqual(r.result.serverInfo.name, 'demo');
  assert(r.result.capabilities.tools, '应声明 tools 能力');
  const dft = await router.handle({ jsonrpc: '2.0', id: 2, method: 'initialize' });
  assertEqual(dft.result.protocolVersion, '2025-06-18');
});

await check('tools/list 返回工具描述', async () => {
  const r = await router.handle({ jsonrpc: '2.0', id: 'a', method: 'tools/list' });
  assertEqual(r.result.tools.length, 3);
  assertEqual(r.result.tools[0].name, 'add');
  assertEqual(r.result.tools[0].description, '两数相加');
  assertEqual(r.result.tools[1].description, '');
  assertEqual(JSON.stringify(r.result.tools[1].inputSchema), JSON.stringify({ type: 'object' }));
});

await check('tools/call 返回文本或 JSON 序列化结果', async () => {
  const r1 = await router.handle({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'add', arguments: { a: 2, b: 5 } } });
  assertEqual(r1.result.isError, false);
  assertEqual(r1.result.content[0].text, '7');
  const r2 = await router.handle({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'order', arguments: { id: 'A-1' } } });
  assertEqual(JSON.parse(r2.result.content[0].text).status, 'paid');
});

await check('未知工具返回 -32602，handler 异常转为 isError', async () => {
  const unknown = await router.handle({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'ghost' } });
  assertEqual(unknown.error.code, -32602);
  assert(unknown.error.message.includes('未知工具'), '错误应说明未知工具');
  const boom = await router.handle({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'boom' } });
  assertEqual(boom.result.isError, true);
  assertEqual(boom.result.content[0].text, '工具内部错误');
});

await check('resources/list 与 resources/read', async () => {
  const list = await router.handle({ jsonrpc: '2.0', id: 7, method: 'resources/list' });
  assertEqual(list.result.resources[0].uri, 'doc://policy');
  const read = await router.handle({ jsonrpc: '2.0', id: 8, method: 'resources/read', params: { uri: 'doc://policy' } });
  assertEqual(read.result.contents[0].text, '七天无理由');
  const missing = await router.handle({ jsonrpc: '2.0', id: 9, method: 'resources/read', params: { uri: 'doc://none' } });
  assertEqual(missing.error.code, -32602);
});

await check('未知方法、通知与非法请求', async () => {
  const unknown = await router.handle({ jsonrpc: '2.0', id: 10, method: 'ping' });
  assertEqual(unknown.error.code, -32601);
  assert(unknown.error.message.includes('ping'), '错误应包含方法名');
  assertEqual(await router.handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const bad = await router.handle({ id: 11, method: 'tools/list' });
  assertEqual(bad.error.code, -32600);
  assertEqual(bad.id, 11);
});
