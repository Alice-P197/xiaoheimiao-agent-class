function makeRouter(tools) {
  return function handle(msg) {
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid Request' } };
    }
    if (!('id' in msg)) return null;
    const { id, method } = msg;
    const params = msg.params ?? {};
    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'demo', version: '1.0.0' },
        },
      };
    }
    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: Object.keys(tools).map((name) => ({ name })) } };
    }
    if (method === 'tools/call') {
      const fn = tools[params.name];
      if (!fn) return { jsonrpc: '2.0', id, error: { code: -32602, message: `未知工具: ${params.name}` } };
      try {
        const out = fn(params.arguments ?? {});
        const text = typeof out === 'string' ? out : JSON.stringify(out);
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }], isError: false } };
      } catch (err) {
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: err.message }], isError: true } };
      }
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
  };
}

const handle = makeRouter({
  add: ({ a, b }) => a + b,
  boom: () => {
    throw new Error('division by zero');
  },
});
const init = handle({ jsonrpc: '2.0', id: 1, method: 'initialize' }).result;
console.log('initialize:', init.protocolVersion, init.serverInfo.name);
const tools = handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' }).result.tools;
console.log('tools:', tools.map((t) => t.name).join(','));
const call = handle({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'add', arguments: { a: 3, b: 4 } } }).result;
console.log('call add:', call.content[0].text, '| isError:', call.isError);
const unknown = handle({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'ghost' } });
console.log('unknown tool:', unknown.error.code, unknown.error.message);
const boom = handle({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'boom' } }).result;
console.log('boom isError:', boom.isError);
console.log('unknown method:', handle({ jsonrpc: '2.0', id: 6, method: 'ping' }).error.code);
const note = handle({ jsonrpc: '2.0', method: 'notifications/initialized' });
console.log('notification:', note === null ? 'null' : 'resp');
