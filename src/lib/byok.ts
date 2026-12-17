/**
 * BYOK（Bring Your Own Key）：浏览器直连 OpenAI 兼容的 Chat Completions 接口。
 *
 * - 配置只保存在当前浏览器（localStorage / sessionStorage），不会被上传到本站。
 * - 请求由浏览器直接发往用户填写的 Base URL。
 */

export type ByokProvider = 'openai' | 'deepseek' | 'custom';

export interface ByokSettings {
  enabled: boolean;
  provider: ByokProvider;
  baseUrl: string;
  model: string;
  apiKey: string;
  remember: boolean;
}

export const BYOK_STORAGE_KEY = 'xiaoheimiao-byok-v1';
const BYOK_SESSION_KEY = 'xiaoheimiao-byok-session-v1';

export const BYOK_PRESETS: Record<ByokProvider, { label: string; baseUrl: string; model: string; hint: string }> = {
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    hint: 'OpenAI 官方接口',
  },
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    hint: 'DeepSeek 开放平台',
  },
  custom: {
    label: '自定义（OpenAI 兼容）',
    baseUrl: '',
    model: '',
    hint: '任何兼容 /chat/completions 的服务，例如通义、Kimi、硅基流动或本地 Ollama',
  },
};

export function defaultByok(): ByokSettings {
  return {
    enabled: false,
    provider: 'openai',
    baseUrl: BYOK_PRESETS.openai.baseUrl,
    model: BYOK_PRESETS.openai.model,
    apiKey: '',
    remember: true,
  };
}

function sanitize(raw: unknown): ByokSettings {
  const base = defaultByok();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const provider: ByokProvider =
    r.provider === 'openai' || r.provider === 'deepseek' || r.provider === 'custom' ? r.provider : base.provider;
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : base.enabled,
    provider,
    baseUrl: typeof r.baseUrl === 'string' ? r.baseUrl : base.baseUrl,
    model: typeof r.model === 'string' ? r.model : base.model,
    apiKey: typeof r.apiKey === 'string' ? r.apiKey : '',
    remember: typeof r.remember === 'boolean' ? r.remember : base.remember,
  };
}

export function loadByok(): ByokSettings {
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY) ?? sessionStorage.getItem(BYOK_SESSION_KEY);
    if (!raw) return defaultByok();
    return sanitize(JSON.parse(raw));
  } catch {
    return defaultByok();
  }
}

/** 保存配置：勾选「记住」写入 localStorage，否则只写入 sessionStorage（关闭标签页即清除） */
export function saveByok(settings: ByokSettings): void {
  try {
    // 没有密钥时不落盘，避免在浏览器里留下空配置
    if (!settings.apiKey.trim()) {
      localStorage.removeItem(BYOK_STORAGE_KEY);
      sessionStorage.removeItem(BYOK_SESSION_KEY);
      return;
    }
    if (settings.remember) {
      localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(settings));
      sessionStorage.removeItem(BYOK_SESSION_KEY);
    } else {
      sessionStorage.setItem(BYOK_SESSION_KEY, JSON.stringify(settings));
      localStorage.removeItem(BYOK_STORAGE_KEY);
    }
  } catch {
    // 浏览器禁用存储时仅保留在内存中
  }
}

export function clearByokStorage(): void {
  try {
    localStorage.removeItem(BYOK_STORAGE_KEY);
    sessionStorage.removeItem(BYOK_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function byokReady(settings: ByokSettings): boolean {
  return Boolean(settings.apiKey.trim() && settings.baseUrl.trim() && settings.model.trim());
}

export function applyProvider(provider: ByokProvider, current: ByokSettings): ByokSettings {
  const preset = BYOK_PRESETS[provider];
  return {
    ...current,
    provider,
    baseUrl: provider === 'custom' ? current.baseUrl || '' : preset.baseUrl,
    model: provider === 'custom' ? current.model || '' : preset.model,
  };
}

// ---------------------------------------------------------------------------
// 计价（美元 / 百万 Token，仅作估算；未知模型返回 null，页面显示「以服务商账单为准」）
// ---------------------------------------------------------------------------

const PRICING: Record<string, { input: number; output: number }> = {
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4o': { input: 2.5, output: 10 },
  'deepseek-chat': { input: 0.27, output: 1.1 },
  'deepseek-reasoner': { input: 0.55, output: 2.19 },
};

export function priceForModel(model: string): { input: number; output: number } | null {
  return PRICING[model.trim().toLowerCase()] ?? null;
}

// ---------------------------------------------------------------------------
// 流式 Chat Completions 客户端
// ---------------------------------------------------------------------------

export interface ByokConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface ChatToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: ChatToolCall[];
  tool_call_id?: string;
}

export interface ChatUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface ChatTurnResult {
  content: string;
  toolCalls: ChatToolCall[];
  usage: ChatUsage | null;
}

export class ByokError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ByokError';
  }
}

export function abortError(): Error {
  const err = new Error('aborted');
  err.name = 'AbortError';
  return err;
}

export function isAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError');
}

const ERROR_HINTS: Record<number, string> = {
  400: '请求参数被拒绝',
  401: 'API Key 无效或已过期',
  403: '没有访问该模型的权限',
  404: 'Base URL 或模型名不正确',
  429: '请求过于频繁或余额不足',
  500: '模型服务内部错误',
  502: '模型服务网关错误',
  503: '模型服务暂不可用',
};

function describeError(status: number, body: string): string {
  let message = body;
  try {
    const parsed = JSON.parse(body);
    const err = parsed?.error;
    if (typeof err === 'string') message = err;
    else if (err && typeof err.message === 'string') message = err.message;
    else if (typeof parsed?.message === 'string') message = parsed.message;
  } catch {
    // 保留原始文本
  }
  message = String(message || '').replace(/\s+/g, ' ').trim().slice(0, 260);
  const hint = ERROR_HINTS[status];
  return `${status}${hint ? ' · ' + hint : ''}${message ? '：' + message : ''}`;
}

function normalizeToolCall(raw: any, fallbackIndex: number): ChatToolCall | null {
  if (!raw || typeof raw !== 'object') return null;
  const fn = raw.function && typeof raw.function === 'object' ? raw.function : {};
  const name = typeof fn.name === 'string' ? fn.name : '';
  if (!name) return null;
  let args = fn.arguments;
  if (typeof args !== 'string') args = args === undefined || args === null ? '{}' : JSON.stringify(args);
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `call_${fallbackIndex}`,
    type: 'function',
    function: { name, arguments: args || '{}' },
  };
}

/**
 * 发起一轮带工具的流式对话。文本增量通过 onDelta 实时回调；
 * 流结束后返回完整文本、工具调用与 usage。
 */
export async function streamChat(
  cfg: ByokConfig,
  messages: ChatMessage[],
  tools: unknown[],
  signal: AbortSignal,
  onDelta: (text: string) => void
): Promise<ChatTurnResult> {
  if (signal.aborted) throw abortError();
  const url = `${cfg.baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cfg.apiKey.trim()}`,
  };
  const makeBody = (withUsage: boolean) => ({
    model: cfg.model.trim(),
    messages,
    tools,
    tool_choice: 'auto',
    temperature: 0,
    stream: true,
    ...(withUsage ? { stream_options: { include_usage: true } } : {}),
  });

  const doFetch = async (body: unknown): Promise<Response> => {
    try {
      return await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
    } catch (err) {
      if (signal.aborted || isAbortError(err)) throw abortError();
      throw new ByokError(
        `无法连接模型接口（${url}）。请检查网络与 Base URL，并确认该服务允许浏览器跨域（CORS）调用。`
      );
    }
  };

  let res = await doFetch(makeBody(true));
  if (!res.ok) {
    const rawText = await res.text().catch(() => '');
    if (res.status === 400 && /stream_options/i.test(rawText)) {
      // 部分兼容接口不识别 stream_options，去掉后重试一次
      res = await doFetch(makeBody(false));
      if (!res.ok) {
        const retryText = await res.text().catch(() => '');
        throw new ByokError('模型接口返回 ' + describeError(res.status, retryText));
      }
    } else {
      throw new ByokError('模型接口返回 ' + describeError(res.status, rawText));
    }
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    // 某些兼容服务忽略 stream 参数，直接返回完整 JSON
    const data: any = await res.json();
    const message = data?.choices?.[0]?.message ?? {};
    const content = typeof message.content === 'string' ? message.content : '';
    if (content) onDelta(content);
    const toolCalls = Array.isArray(message.tool_calls)
      ? message.tool_calls.map((c: any, i: number) => normalizeToolCall(c, i)).filter(Boolean)
      : [];
    return { content, toolCalls: toolCalls as ChatToolCall[], usage: (data?.usage as ChatUsage) ?? null };
  }

  if (!res.body) throw new ByokError('模型接口没有返回响应体');

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let content = '';
  let usage: ChatUsage | null = null;
  let finished = false;
  const calls = new Map<number, { id: string; name: string; args: string }>();

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(':') || !trimmed.startsWith('data:')) return;
    const payload = trimmed.slice(5).trim();
    if (!payload) return;
    if (payload === '[DONE]') {
      finished = true;
      return;
    }
    let chunk: any;
    try {
      chunk = JSON.parse(payload);
    } catch {
      return;
    }
    if (chunk?.error) {
      const errMsg = typeof chunk.error === 'string' ? chunk.error : chunk.error.message || JSON.stringify(chunk.error);
      throw new ByokError('模型接口错误：' + errMsg);
    }
    if (chunk?.usage) usage = chunk.usage as ChatUsage;
    const delta = chunk?.choices?.[0]?.delta;
    if (!delta) return;
    if (typeof delta.content === 'string' && delta.content) {
      content += delta.content;
      onDelta(delta.content);
    }
    if (Array.isArray(delta.tool_calls)) {
      for (const part of delta.tool_calls) {
        const idx = typeof part?.index === 'number' ? part.index : 0;
        let cur = calls.get(idx);
        if (!cur) {
          cur = { id: '', name: '', args: '' };
          calls.set(idx, cur);
        }
        if (typeof part?.id === 'string' && part.id) cur.id = part.id;
        const fn = part?.function;
        if (fn) {
          if (typeof fn.name === 'string' && fn.name) cur.name += fn.name;
          if (typeof fn.arguments === 'string') cur.args += fn.arguments;
        }
      }
    }
  };

  try {
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl = buffer.indexOf('\n');
      while (nl >= 0 && !finished) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        handleLine(line);
        nl = buffer.indexOf('\n');
      }
    }
    if (!finished && buffer.trim()) handleLine(buffer);
    if (finished) {
      try {
        await reader.cancel();
      } catch {
        // ignore
      }
    }
  } catch (err) {
    if (err instanceof ByokError) throw err;
    if (signal.aborted || isAbortError(err)) throw abortError();
    throw new ByokError('读取模型流式响应中断：' + (err instanceof Error ? err.message : String(err)));
  }

  const toolCalls: ChatToolCall[] = [...calls.entries()]
    .sort((a, b) => a[0] - b[0])
    .filter(([, c]) => c.name)
    .map(([idx, c], i) => ({
      id: c.id || `call_${idx}_${i}`,
      type: 'function' as const,
      function: { name: c.name, arguments: c.args || '{}' },
    }));

  return { content, toolCalls, usage };
}
