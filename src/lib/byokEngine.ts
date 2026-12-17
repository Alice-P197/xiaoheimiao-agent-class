import {
  OPENAI_TOOLS,
  executeTool,
  type ApprovalRequest,
  type WbHooks,
  type WbTrace,
  type WbUsage,
} from './workbenchEngine';
import {
  abortError,
  isAbortError,
  priceForModel,
  streamChat,
  type ByokConfig,
  type ChatMessage,
} from './byok';

/**
 * BYOK 真实模型模式的主循环：浏览器直连用户填写的 Chat Completions 接口。
 * 与内置演示引擎共用同一套工具、权限策略、审批卡片、trace 与预算面板。
 */

const SYSTEM_PROMPT =
  '你是小黑喵工作台的客服 Agent。回答必须基于工具返回的事实，不得编造订单或制度条文。' +
  '办理退款时先调用 lookup_order 查询订单，再调用 check_policy 核对政策，确认符合条件后调用 create_refund；' +
  '写入类工具会触发人工确认，如果用户拒绝或工具返回错误，要如实说明未产生任何写入。' +
  '涉及制度问题时使用 search_kb 并给出来源；涉及金额计算时使用 calculator。';

const TOOL_POLICY: Record<string, { policy: 'allow' | 'ask'; risk: string }> = {
  lookup_order: { policy: 'allow', risk: '只读' },
  check_policy: { policy: 'allow', risk: '只读' },
  search_kb: { policy: 'allow', risk: '只读' },
  calculator: { policy: 'allow', risk: '只读' },
  create_refund: { policy: 'ask', risk: '生效写入' },
};

const MAX_TURNS = 6;

export interface ByokHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ByokHooks extends WbHooks {
  history?: ByokHistoryItem[];
}

export type ByokRunResult = { status: 'done' | 'stopped' | 'error'; error?: string };

const estimateTokens = (text: string) => Math.max(1, Math.ceil(text.length / 1.6));

export async function runByokTask(task: string, hooks: ByokHooks, cfg: ByokConfig): Promise<ByokRunResult> {
  const { emit, approve, signal, history = [] } = hooks;

  const messages: ChatMessage[] = [{ role: 'system', content: SYSTEM_PROMPT }];
  for (const item of history) {
    if (item.content && (item.role === 'user' || item.role === 'assistant')) {
      messages.push({ role: item.role, content: item.content });
    }
  }
  messages.push({ role: 'user', content: task });

  let seq = 0;
  const trace = (entry: Omit<WbTrace, 'id'>) => emit({ type: 'trace', entry: { ...entry, id: `b${++seq}` } });
  const say = (text: string) => {
    emit({ type: 'phase', phase: 'streaming' });
    emit({ type: 'assistant_delta', text });
    emit({ type: 'assistant_end' });
  };

  const pricing = priceForModel(cfg.model);
  const usage: WbUsage = {
    tokens: 0,
    cost: 0,
    turn: 0,
    promptTokens: 0,
    completionTokens: 0,
    costKnown: pricing !== null,
  };

  trace({
    kind: 'plan',
    title: `BYOK 直连：${cfg.model}`,
    detail: '浏览器直接请求你填写的模型接口，密钥不经过本站服务器',
    tone: 'info',
  });

  try {
    for (let turn = 1; turn <= MAX_TURNS; turn += 1) {
      if (signal.aborted) throw abortError();
      usage.turn = turn;
      emit({ type: 'phase', phase: 'thinking' });
      trace({ kind: 'assistant', title: `第 ${turn} 轮：请求模型决策`, detail: `${cfg.model} · 工具 ${OPENAI_TOOLS.length} 个`, tone: 'info' });

      const turnResult = await streamChat(cfg, messages, OPENAI_TOOLS, signal, (text) => {
        emit({ type: 'assistant_delta', text });
      });
      emit({ type: 'assistant_end' });

      const estimatePrompt =
        estimateTokens(
          messages
            .map((m) => `${m.content ?? ''}${m.tool_calls ? JSON.stringify(m.tool_calls) : ''}`)
            .join('\n')
        ) + 80;
      const estimateCompletion = estimateTokens(
        turnResult.content + (turnResult.toolCalls.length ? JSON.stringify(turnResult.toolCalls) : '')
      );
      const promptTokens =
        Number(turnResult.usage?.prompt_tokens) > 0 ? Number(turnResult.usage?.prompt_tokens) : estimatePrompt;
      const completionTokens =
        Number(turnResult.usage?.completion_tokens) > 0
          ? Number(turnResult.usage?.completion_tokens)
          : estimateCompletion;

      usage.promptTokens = (usage.promptTokens ?? 0) + promptTokens;
      usage.completionTokens = (usage.completionTokens ?? 0) + completionTokens;
      usage.tokens = usage.promptTokens + usage.completionTokens;
      usage.cost = pricing
        ? Number((((usage.promptTokens / 1e6) * pricing.input + (usage.completionTokens / 1e6) * pricing.output) || 0).toFixed(6))
        : 0;
      usage.costKnown = pricing !== null;
      emit({ type: 'usage', usage: { ...usage } });

      if (turnResult.toolCalls.length === 0) {
        if (!turnResult.content.trim()) {
          say(`模型没有返回任何内容（第 ${turn} 轮）。可以再试一次，或检查模型 ${cfg.model} 是否支持工具调用。`);
        }
        trace({ kind: 'final', title: '最终回答', detail: `第 ${turn} 轮未再请求工具，主循环结束`, tone: 'info' });
        emit({ type: 'phase', phase: 'done' });
        return { status: 'done' };
      }

      messages.push({ role: 'assistant', content: turnResult.content || '', tool_calls: turnResult.toolCalls });

      for (const call of turnResult.toolCalls) {
        if (signal.aborted) throw abortError();
        const name = call.function.name;
        const rawArgs = call.function.arguments || '{}';
        trace({ kind: 'assistant', title: '模型决定调用工具', detail: `${name}(${rawArgs})`, tone: 'info' });

        let args: Record<string, unknown> | null = null;
        try {
          const parsed = JSON.parse(rawArgs);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
        } catch {
          args = null;
        }

        let observation: Record<string, unknown>;
        if (!args) {
          trace({ kind: 'permission', title: '参数解析失败', detail: `${name} · 模型给出的参数不是合法 JSON 对象`, tone: 'deny' });
          observation = { ok: false, error: '工具参数不是合法的 JSON 对象' };
        } else {
          const spec = TOOL_POLICY[name];
          if (!spec) {
            trace({ kind: 'permission', title: '权限判定：deny', detail: `${name} · 未注册工具 · 拒绝执行`, tone: 'deny' });
            observation = { ok: false, error: `未知工具 ${name}` };
          } else if (spec.policy === 'ask') {
            const req: ApprovalRequest = {
              name,
              args,
              reason: `为订单 ${String(args.orderId ?? '')} 创建退款单，金额 ${String(args.amount ?? '')} 元，提交后进入退款流程。`,
              risk: spec.risk,
            };
            trace({ kind: 'tool', title: `调用 ${name}`, detail: rawArgs, tone: 'ask' });
            trace({ kind: 'permission', title: '等待用户确认：ask', detail: `${name} · ${spec.risk} · 需要人工确认`, tone: 'ask' });
            emit({ type: 'phase', phase: 'awaiting_permission' });
            const approved = await approve(req);
            if (signal.aborted) throw abortError();
            emit({ type: 'phase', phase: 'tool' });
            if (!approved) {
              trace({ kind: 'permission', title: '用户拒绝执行', detail: `${name} · ${spec.risk}`, tone: 'deny' });
              observation = { ok: false, error: '用户拒绝执行，未产生任何写入' };
            } else {
              trace({ kind: 'permission', title: '用户已允许执行', detail: `${name} · ${spec.risk}`, tone: 'ok' });
              observation = executeTool(name, args).observation;
            }
          } else {
            trace({ kind: 'tool', title: `调用 ${name}`, detail: rawArgs, tone: 'info' });
            trace({ kind: 'permission', title: '权限判定：allow', detail: `${name} · ${spec.risk} · 自动允许`, tone: 'ok' });
            emit({ type: 'phase', phase: 'tool' });
            observation = executeTool(name, args).observation;
          }
        }

        const isErr = observation.ok === false || typeof observation.error === 'string';
        trace({
          kind: 'result',
          title: '观察结果',
          detail: JSON.stringify(observation),
          tone: isErr ? 'deny' : 'ok',
        });
        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(observation) });
      }
    }

    say(`已达到最大轮次（${MAX_TURNS} 轮），任务还没有完成。可以补充信息或把任务说得更具体后再试一次。`);
    trace({ kind: 'system', title: '达到最大轮次', detail: `maxTurns=${MAX_TURNS}，停止循环`, tone: 'deny' });
    emit({ type: 'phase', phase: 'done' });
    return { status: 'done' };
  } catch (err) {
    if (signal.aborted || isAbortError(err)) {
      emit({ type: 'phase', phase: 'stopped' });
      trace({ kind: 'system', title: '运行已停止', detail: '用户取消，未完成的工具不会继续执行', tone: 'deny' });
      return { status: 'stopped' };
    }
    const message = err instanceof Error ? err.message : String(err);
    emit({ type: 'assistant_delta', text: `调用模型失败：${message}` });
    emit({ type: 'assistant_end' });
    trace({ kind: 'system', title: '运行异常', detail: message, tone: 'deny' });
    emit({ type: 'phase', phase: 'error' });
    return { status: 'error', error: message };
  }
}
