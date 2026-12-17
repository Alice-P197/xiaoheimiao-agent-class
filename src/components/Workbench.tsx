import { useEffect, useRef, useState } from 'react';
import { WORKBENCH_TOOLS } from '../data/studio';
import {
  runWorkbenchTask,
  type ApprovalRequest,
  type WbEvent,
  type WbPhase,
  type WbTrace,
  type WbUsage,
} from '../lib/workbenchEngine';
import { runByokTask } from '../lib/byokEngine';
import { byokReady, type ByokSettings } from '../lib/byok';
import { Icon } from './Icon';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface Session {
  id: string;
  title: string;
  messages: ChatMsg[];
  trace: WbTrace[];
  usage: WbUsage;
  phase: WbPhase;
  ran: boolean;
}

const PHASE_LABEL: Record<WbPhase, string> = {
  idle: '就绪',
  thinking: '思考中',
  streaming: '生成回答',
  tool: '执行工具',
  awaiting_permission: '等待确认',
  done: '已完成',
  stopped: '已停止',
  error: '调用失败',
};

const BUDGET = 8000;
const QUICK_PROMPTS = [
  { label: '订单能退款吗', text: '订单 A-1042 能退款吗？' },
  { label: '算金额与含税价', text: '帮我算一下 199 + 249 再加 15%' },
  { label: '退款多久到账', text: '退款多久到账？' },
];

let seq = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${seq++}`;

function newSession(): Session {
  return {
    id: uid('s'),
    title: '新会话',
    messages: [],
    trace: [],
    usage: { tokens: 0, cost: 0, turn: 0 },
    phase: 'idle',
    ran: false,
  };
}

const TONE_CLASS: Record<string, string> = {
  ok: 'is-ok',
  ask: 'is-ask',
  deny: 'is-deny',
  info: 'is-info',
};

export function Workbench({ byok = null }: { byok?: ByokSettings | null }) {
  const live = Boolean(byok && byok.enabled && byokReady(byok));
  const first = useRef<Session | null>(null);
  if (!first.current) first.current = newSession();
  const [sessions, setSessions] = useState<Session[]>([first.current]);
  const [activeId, setActiveId] = useState(first.current.id);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<ApprovalRequest | null>(null);

  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const abortRef = useRef<AbortController | null>(null);
  const approvalRef = useRef<((ok: boolean) => void) | null>(null);
  const streamingMsgRef = useRef<string | null>(null);
  const runningRef = useRef(false);
  const runIdRef = useRef(0);
  const chatRef = useRef<HTMLDivElement>(null);
  const traceRef = useRef<HTMLDivElement>(null);

  const active = sessions.find((s) => s.id === activeId) ?? sessions[0];
  const busy = ['thinking', 'streaming', 'tool', 'awaiting_permission'].includes(active.phase);

  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active.messages, active.phase, pending]);

  useEffect(() => {
    const el = traceRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active.trace]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  const patchActive = (fn: (s: Session) => Session) => {
    const id = activeIdRef.current;
    setSessions((prev) => prev.map((s) => (s.id === id ? fn(s) : s)));
  };

  const applyEvent = (ev: WbEvent) => {
    if (ev.type === 'phase') {
      patchActive((s) => ({ ...s, phase: ev.phase }));
    } else if (ev.type === 'usage') {
      patchActive((s) => ({ ...s, usage: ev.usage }));
    } else if (ev.type === 'trace') {
      patchActive((s) => ({ ...s, trace: [...s.trace, ev.entry] }));
    } else if (ev.type === 'assistant_delta') {
      const id = streamingMsgRef.current;
      if (!id) {
        const newId = uid('m');
        streamingMsgRef.current = newId;
        patchActive((s) => ({ ...s, messages: [...s.messages, { id: newId, role: 'assistant', content: ev.text }] }));
      } else {
        patchActive((s) => ({
          ...s,
          messages: s.messages.map((m) => (m.id === id ? { ...m, content: m.content + ev.text } : m)),
        }));
      }
    } else if (ev.type === 'assistant_end') {
      streamingMsgRef.current = null;
    }
  };

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || runningRef.current) return;
    setInput('');
    setPending(null);
    streamingMsgRef.current = null;
    runningRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    const runId = ++runIdRef.current;
    const history = active.messages
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));
    const settings = live && byok ? { baseUrl: byok.baseUrl, model: byok.model, apiKey: byok.apiKey } : null;

    patchActive((s) => ({
      ...s,
      title: s.title === '新会话' ? (text.length > 16 ? text.slice(0, 16) + '…' : text) : s.title,
      messages: [...s.messages, { id: uid('m'), role: 'user', content: text }],
      trace: [],
      usage: { tokens: 0, cost: 0, turn: 0 },
      phase: 'thinking',
      ran: false,
    }));

    const emit = (ev: WbEvent) => {
      if (runIdRef.current === runId) applyEvent(ev);
    };
    const approve = (req: ApprovalRequest) =>
      new Promise<boolean>((resolve) => {
        approvalRef.current = resolve;
        setPending(req);
      });

    try {
      const result = settings
        ? await runByokTask(text, { emit, signal: controller.signal, approve, history }, settings)
        : await runWorkbenchTask(text, { emit, signal: controller.signal, approve });
      if (result.status === 'done' && runIdRef.current === runId) {
        patchActive((s) => ({ ...s, ran: true, phase: 'done' }));
        try {
          localStorage.setItem('xiaoheimiao-workbench-ran-v1', '1');
        } catch {
          /* ignore */
        }
      }
    } catch {
      // run was stopped or superseded; state was already reset by stop()
    } finally {
      if (runIdRef.current === runId) {
        runningRef.current = false;
        abortRef.current = null;
        approvalRef.current = null;
        streamingMsgRef.current = null;
        setPending(null);
      }
    }
  };

  const decide = (ok: boolean) => {
    const resolve = approvalRef.current;
    approvalRef.current = null;
    setPending(null);
    if (ok) patchActive((s) => ({ ...s, phase: 'tool' }));
    resolve?.(ok);
  };

  const stop = () => {
    runIdRef.current += 1;
    runningRef.current = false;
    const resolve = approvalRef.current;
    approvalRef.current = null;
    streamingMsgRef.current = null;
    setPending(null);
    resolve?.(false);
    abortRef.current?.abort();
    abortRef.current = null;
    patchActive((s) =>
      ['thinking', 'streaming', 'tool', 'awaiting_permission'].includes(s.phase)
        ? {
            ...s,
            phase: 'stopped',
            trace: [...s.trace, { id: uid('t'), kind: 'system', title: '运行已停止', detail: '用户取消，未完成的工具不会继续执行', tone: 'deny' }],
          }
        : s
    );
  };

  const startNew = () => {
    stop();
    runningRef.current = false;
    streamingMsgRef.current = null;
    const s = newSession();
    setSessions((prev) => [s, ...prev]);
    setActiveId(s.id);
    activeIdRef.current = s.id;
    setPending(null);
  };

  const selectSession = (id: string) => {
    if (id === activeIdRef.current) return;
    stop();
    runningRef.current = false;
    streamingMsgRef.current = null;
    setPending(null);
    setActiveId(id);
    activeIdRef.current = id;
  };

  const usagePct = Math.min(100, Math.round((active.usage.tokens / BUDGET) * 100));

  return (
    <section className="wb" aria-label="小黑喵 Agent 工作台交互演示">
      <div className="wb-top">
        <div className="wb-brand">
          <span className="wb-logo" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 40 40">
              <path d="M11.5 17.5 L10 9.5 L17 13.6 H23 L30 9.5 L28.5 17.5 V26.5 A4.5 4.5 0 0 1 24 31 H16 A4.5 4.5 0 0 1 11.5 26.5 Z" fill="none" stroke="#F6F8F4" strokeWidth="2.8" strokeLinejoin="round" />
              <circle cx="16.4" cy="22.4" r="2.2" fill="#F4A61A" />
              <circle cx="23.6" cy="22.4" r="2.2" fill="#5B84FF" />
            </svg>
          </span>
          <div>
            <strong>小黑喵工作台</strong>
            <span>Agent 应用实时演示</span>
          </div>
        </div>
        <div className="wb-top-meta">
          <span className={`wb-mode ${live ? 'is-byok' : ''}`} data-testid="wb-mode">
            {live && byok ? `BYOK · ${byok.model}` : '内置演示引擎 · 无需 API Key'}
          </span>
          <span className={`wb-status is-${active.phase}`}>
            <span className="wb-status-dot" aria-hidden="true" />
            {PHASE_LABEL[active.phase]}
          </span>
        </div>
      </div>

      <div className="wb-body">
        <aside className="wb-sessions" aria-label="会话列表">
          <div className="wb-col-head">
            <span>会话</span>
            <button type="button" className="wb-new" onClick={startNew}>
              新建
            </button>
          </div>
          <ul>
            {sessions.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`wb-session ${s.id === activeId ? 'is-active' : ''}`}
                  onClick={() => selectSession(s.id)}
                >
                  <span className="wb-session-title">{s.title}</span>
                  <span className="wb-session-meta">{s.messages.filter((m) => m.role === 'user').length} 条提问</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="wb-sessions-note">
            <Icon name="lock" size={13} />
            写入类工具执行前必须确认
          </div>
        </aside>

        <div className="wb-chat">
          <div className="wb-messages" ref={chatRef} aria-live="polite">
            {active.messages.length === 0 && !pending && (
              <div className="wb-welcome">
                <div className="wb-welcome-kicker">{live && byok ? `小黑喵 Agent 工作台 · BYOK 真实模型` : '小黑喵 Agent 工作台'}</div>
                <h3>一个会调工具、先确认再写入、全程留痕的 Agent 应用</h3>
                <p>
                  {live && byok
                    ? `当前由你的模型 ${byok.model} 驱动：请求从浏览器直连你填写的接口，密钥不经过本站。它会自己决定调用哪些工具，在写入前停下来等你确认，并把每一步写进右侧运行轨迹。`
                    : '选一个任务，看看它如何思考、调用工具、在写入前停下来等你确认，并把每一步写进右侧运行轨迹。'}
                </p>
                <div className="wb-quick">
                  {QUICK_PROMPTS.map((q) => (
                    <button key={q.text} type="button" className="wb-quick-btn" onClick={() => send(q.text)}>
                      <span>{q.label}</span>
                      <Icon name="arrow-right" size={14} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {active.messages.map((m) => (
              <div key={m.id} className={`wb-msg wb-msg--${m.role}`}>
                <span className="wb-avatar" aria-hidden="true">
                  {m.role === 'user' ? '你' : '喵'}
                </span>
                <div className="wb-bubble">{m.content}</div>
              </div>
            ))}

            {active.ran && active.phase === 'done' && (
              <div className="wb-achievement">
                <Icon name="circle-check" size={17} />
                你刚刚跑通了一次完整 Agent 任务：模型决策 → 工具调用 → 权限判定 → 可审计输出。
              </div>
            )}

            {pending && (
              <div className="wb-approval" role="alertdialog" aria-label="工具执行确认">
                <div className="wb-approval-head">
                  <Icon name="lock" size={15} />
                  需要你的确认
                  <span className="wb-risk">{pending.risk}</span>
                </div>
                <p className="wb-approval-reason">
                  <code>{pending.name}</code> {pending.reason}
                </p>
                <pre>{JSON.stringify(pending.args, null, 2)}</pre>
                <div className="wb-approval-actions">
                  <button type="button" className="btn btn-sm wb-deny" onClick={() => decide(false)}>
                    拒绝
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => decide(true)}>
                    允许执行
                  </button>
                </div>
              </div>
            )}
          </div>

          <form
            className="wb-composer"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={pending ? '等待你确认工具调用…' : '输入任务，例如：订单 A-1042 能退款吗？'}
              disabled={busy}
              aria-label="输入任务"
            />
            {busy ? (
              <button type="button" className="wb-stop" onClick={stop}>
                停止
              </button>
            ) : (
              <button type="submit" className="wb-send" disabled={!input.trim()}>
                发送
              </button>
            )}
          </form>
        </div>

        <aside className="wb-side" aria-label="运行轨迹与权限">
          <div className="wb-trace-panel">
            <div className="wb-trace-head">
              <span>运行轨迹</span>
              <span>{active.trace.length} 个事件</span>
            </div>
            <div className="wb-trace-list" ref={traceRef}>
              {active.trace.length === 0 && <div className="wb-trace-empty">运行后在这里查看每一步决策与工具输出</div>}
              {active.trace.map((t) => (
                <div key={t.id} className={`wb-trace-item ${TONE_CLASS[t.tone ?? 'info']}`}>
                  <span className="wb-trace-dot" aria-hidden="true" />
                  <div>
                    <strong>{t.title}</strong>
                    {t.detail && <code>{t.detail}</code>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="wb-policy-panel">
            <div className="wb-policy-head">工具与权限</div>
            <ul>
              {WORKBENCH_TOOLS.map((tool) => (
                <li key={tool.name}>
                  <code>{tool.name}</code>
                  <span className={tool.policy === '需要确认' ? 'is-ask' : 'is-allow'}>{tool.policy}</span>
                </li>
              ))}
            </ul>
            <div className="wb-budget">
              <div className="wb-budget-row">
                <span>上下文预算</span>
                <span>
                  {active.usage.tokens} / {BUDGET} tokens
                </span>
              </div>
              <div className="wb-budget-bar">
                <span style={{ width: `${usagePct}%` }} />
              </div>
              <div className="wb-budget-foot">
                <span>轮次 {active.usage.turn}</span>
                <span>
                  {live && active.usage.costKnown === false
                    ? '费用以服务商账单为准'
                    : `估算成本 $${active.usage.cost.toFixed(4)}`}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
