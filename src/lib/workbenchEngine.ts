export type WbPhase = 'idle' | 'thinking' | 'streaming' | 'tool' | 'awaiting_permission' | 'done' | 'stopped';

export type TraceKind = 'plan' | 'assistant' | 'tool' | 'permission' | 'result' | 'final' | 'system';

export interface WbTrace {
  id: string;
  kind: TraceKind;
  title: string;
  detail?: string;
  tone?: 'ok' | 'ask' | 'deny' | 'info';
}

export interface WbUsage {
  tokens: number;
  cost: number;
  turn: number;
}

export interface ApprovalRequest {
  name: string;
  args: Record<string, unknown>;
  reason: string;
  risk: string;
}

export type WbEvent =
  | { type: 'phase'; phase: WbPhase }
  | { type: 'assistant_delta'; text: string }
  | { type: 'assistant_end' }
  | { type: 'trace'; entry: WbTrace }
  | { type: 'usage'; usage: WbUsage };

export interface WbHooks {
  emit: (event: WbEvent) => void;
  approve: (req: ApprovalRequest) => Promise<boolean>;
  signal: AbortSignal;
}

const abortError = () => {
  const err = new Error('aborted');
  err.name = 'AbortError';
  return err;
};

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(abortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

const TOOL_POLICY: Record<string, { policy: 'allow' | 'ask' | 'deny'; risk: string }> = {
  lookup_order: { policy: 'allow', risk: '只读' },
  check_policy: { policy: 'allow', risk: '只读' },
  search_kb: { policy: 'allow', risk: '只读' },
  calculator: { policy: 'allow', risk: '只读' },
  create_refund: { policy: 'ask', risk: '生效写入' },
};

function perm(name: string): Omit<WbTrace, 'id'> {
  const p = TOOL_POLICY[name] ?? { policy: 'deny' as const, risk: '未知' };
  const allow = p.policy === 'allow';
  return {
    kind: 'permission',
    title: allow ? '权限判定：allow' : '权限判定：ask',
    detail: `${name} · ${p.risk} · ${allow ? '自动允许' : '需要人工确认'}`,
    tone: allow ? 'ok' : 'ask',
  };
}

const KB: Array<{ id: string; source: string; keywords: string[]; text: string }> = [
  {
    id: 'refund-time',
    source: '《退款规则》v3.2 §2.1',
    keywords: ['到账', '多久', '退款', '退回'],
    text: '退款到账时间：审核通过后 7 个工作日内原路退回。',
  },
  {
    id: 'invoice',
    source: '《发票制度》v1.8 §3',
    keywords: ['发票', '开票'],
    text: '发票将在订单完成后 3 个工作日内开具并发送到预留邮箱。',
  },
  {
    id: 'refund-rule',
    source: '《退货规则》v2.4 §1.2',
    keywords: ['退货', '七天', '7天', '无理由', '条件'],
    text: '签收后 7 天内可申请无理由退货，生鲜类与已激活的虚拟商品除外。',
  },
];

async function typeOut(text: string, hooks: WbHooks) {
  const chunks = text.match(/[\s\S]{1,2}/g) ?? [];
  for (const chunk of chunks) {
    if (hooks.signal.aborted) throw abortError();
    hooks.emit({ type: 'assistant_delta', text: chunk });
    await wait(16, hooks.signal);
  }
  hooks.emit({ type: 'assistant_end' });
}

export async function runWorkbenchTask(
  task: string,
  hooks: WbHooks
): Promise<{ status: 'done' | 'stopped' }> {
  const { emit, approve, signal } = hooks;
  const usage: WbUsage = { tokens: 0, cost: 0, turn: 0 };
  let seq = 0;
  const trace = (entry: Omit<WbTrace, 'id'>) => emit({ type: 'trace', entry: { ...entry, id: `t${++seq}` } });
  const bump = (text: string) => {
    usage.turn += 1;
    usage.tokens += Math.ceil(text.length / 1.6) + 14;
    usage.cost = Number(((usage.tokens / 1000) * 0.002).toFixed(4));
    emit({ type: 'usage', usage: { ...usage } });
  };

  const say = async (text: string) => {
    emit({ type: 'phase', phase: 'streaming' });
    bump(text);
    await typeOut(text, hooks);
  };

  const plan = (detail: string) => trace({ kind: 'plan', title: '理解目标并规划', detail, tone: 'info' });

  try {
    emit({ type: 'phase', phase: 'thinking' });
    await wait(260, signal);

    const text = task.trim();
    const isKb = /政策|到账|多久|发票|规则|制度|条件|资料|知识库/.test(text);
    const wantsRefund = /退/.test(text) && /(订单|A-1042|能|可以|帮我|直接|申请|办理|退款)/i.test(text);
    // 制度咨询优先走知识库，例如「退款多久到账？」不应触发退款申请流程
    const isRefund = wantsRefund && !isKb;
    const orderOnly = /订单|A-1042|签收|物流/i.test(text);
    const isCalc = /算|计算|加|和|×|\*|\+|折扣|百分之|%|多少钱/.test(text) && /\d/.test(text);

    if (isRefund || orderOnly) {
      const idMatch = text.match(/[A-Za-z]-\d{3,}/);
      const orderId = idMatch ? idMatch[0].toUpperCase() : 'A-1042';
      plan(`识别意图：${isRefund ? '退款申请' : '订单查询'} → 查询订单${isRefund ? ' → 核对政策 → 写入前确认' : ''} → 生成答复`);

      // Turn 1: lookup_order
      emit({ type: 'phase', phase: 'thinking' });
      bump('我先查询订单状态。');
      trace({ kind: 'assistant', title: '模型决定调用工具', detail: `lookup_order({ "orderId": "${orderId}" })` });
      trace({ kind: 'tool', title: '调用 lookup_order', detail: JSON.stringify({ orderId }), tone: 'info' });
      trace(perm('lookup_order'));
      emit({ type: 'phase', phase: 'tool' });
      await wait(320, signal);
      let order: { orderId: string; status: string; days: number; amount: number; category: string } | null = null;
      if (orderId === 'A-1042') {
        order = { orderId, status: 'delivered', days: 3, amount: 59, category: '数码' };
      }
      const orderObs = order ?? { error: `订单 ${orderId} 不存在` };
      trace({ kind: 'result', title: '观察结果', detail: JSON.stringify(orderObs), tone: order ? 'ok' : 'deny' });

      if (!order) {
        await say(`没有查到订单 ${orderId}。请确认订单号是否正确，或者提供下单手机号后四位，我再帮你核对。`);
        trace({ kind: 'final', title: '最终回答', detail: '未找到订单，引导用户核对订单号', tone: 'info' });
        emit({ type: 'phase', phase: 'done' });
        return { status: 'done' };
      }

      await say(`已查到订单 ${order.orderId}：状态为「已签收」，签收 ${order.days} 天，实付 ${order.amount} 元。`);

      if (!isRefund) {
        trace({ kind: 'final', title: '最终回答', detail: '返回订单状态与签收信息', tone: 'info' });
        emit({ type: 'phase', phase: 'done' });
        return { status: 'done' };
      }

      // Turn 2: check_policy
      emit({ type: 'phase', phase: 'thinking' });
      bump('核对退款政策。');
      trace({ kind: 'assistant', title: '模型决定调用工具', detail: `check_policy({ "category": "${order.category}", "days": ${order.days} })` });
      trace({ kind: 'tool', title: '调用 check_policy', detail: JSON.stringify({ category: order.category, days: order.days }), tone: 'info' });
      trace(perm('check_policy'));
      emit({ type: 'phase', phase: 'tool' });
      await wait(300, signal);
      const policy = { eligible: order.days <= 7, rule: '7 天无理由退货', windowDays: 7 };
      trace({ kind: 'result', title: '观察结果', detail: JSON.stringify(policy), tone: 'ok' });
      await say(`政策核对完成：签收 ${order.days} 天，符合「7 天无理由退货」，可退金额 ${order.amount} 元。`);

      // Turn 3: create_refund — requires approval
      emit({ type: 'phase', phase: 'thinking' });
      bump('准备创建退款单。');
      const refundArgs = { orderId: order.orderId, amount: order.amount, reason: '七天无理由' };
      trace({ kind: 'assistant', title: '模型决定调用工具', detail: `create_refund(${JSON.stringify(refundArgs)})` });
      trace({ kind: 'tool', title: '调用 create_refund', detail: JSON.stringify(refundArgs), tone: 'ask' });
      trace({ kind: 'permission', title: '等待用户确认：ask', detail: 'create_refund · 生效写入 · 需要人工确认', tone: 'ask' });
      emit({ type: 'phase', phase: 'awaiting_permission' });
      const approved = await approve({
        name: 'create_refund',
        args: refundArgs,
        reason: '为订单 A-1042 创建退款单，金额 59 元，提交后进入退款流程。',
        risk: '生效写入',
      });
      if (signal.aborted) throw abortError();
      emit({ type: 'phase', phase: 'tool' });
      trace({
        kind: 'permission',
        title: approved ? '用户已允许执行' : '用户拒绝执行',
        detail: 'create_refund · 生效写入',
        tone: approved ? 'ok' : 'deny',
      });
      await wait(280, signal);
      if (approved) {
        const result = { refundId: 'R-1042', orderId: order.orderId, amount: order.amount, status: 'created', eta: '3 个工作日内原路退回' };
        trace({ kind: 'result', title: '观察结果', detail: JSON.stringify(result), tone: 'ok' });
        await say(
          `已为订单 ${order.orderId} 创建退款单（单号 ${result.refundId}，金额 ${order.amount} 元）。审核通过后预计 3 个工作日内原路退回，请留意短信通知。`
        );
        trace({ kind: 'final', title: '最终回答', detail: '退款单已创建并告知到账时效', tone: 'info' });
      } else {
        trace({
          kind: 'result',
          title: '观察结果',
          detail: JSON.stringify({ ok: false, error: '用户拒绝执行，未创建退款单' }),
          tone: 'deny',
        });
        await say('已取消退款申请，没有创建任何退款单，订单 A-1042 保持「已签收」状态。需要我帮你了解退货条件或转人工客服吗？');
        trace({ kind: 'final', title: '最终回答', detail: '尊重用户拒绝，说明未产生任何写入', tone: 'info' });
      }
      emit({ type: 'phase', phase: 'done' });
      return { status: 'done' };
    }

    if (isCalc) {
      plan('识别意图：数值计算 → calculator（只读）→ 给出结果与步骤');
      emit({ type: 'phase', phase: 'thinking' });
      bump('准备计算表达式。');
      const nums = (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
      let result: { expression: string; value: number } | null = null;
      const exprMatch = text.match(/[\d\s.+\-*/×()]+/g)?.map((s) => s.trim()).filter((s) => /[\d]/.test(s) && /[+\-*/×]/.test(s)).pop();
      if (nums.length >= 3 && /%|百分之|加|增|税|折扣/.test(text)) {
        // 自然语言金额题：「199 + 249 再加 15%」
        const base = nums[0] + nums[1];
        const value = Number((base * (1 + nums[2] / 100)).toFixed(2));
        result = { expression: `${nums[0]} + ${nums[1]} = ${base}；${base} × (1 + ${nums[2]}%) = ${value}`, value };
      } else if (exprMatch) {
        const expr = exprMatch.replace(/×/g, '*');
        if (/^[\d\s.+\-*/()]+$/.test(expr)) {
          try {
            const value = Number(new Function(`return (${expr})`)());
            if (Number.isFinite(value)) result = { expression: expr, value };
          } catch {
            result = null;
          }
        }
      }
      if (!result && nums.length >= 2) {
        result = { expression: `${nums[0]} + ${nums[1]}`, value: nums[0] + nums[1] };
      }
      const args = { expression: result?.expression ?? text };
      trace({ kind: 'assistant', title: '模型决定调用工具', detail: `calculator(${JSON.stringify(args)})` });
      trace({ kind: 'tool', title: '调用 calculator', detail: JSON.stringify(args), tone: 'info' });
      trace(perm('calculator'));
      emit({ type: 'phase', phase: 'tool' });
      await wait(260, signal);
      const obs = result ? { ok: true, value: result.value, expression: result.expression } : { ok: false, error: '无法解析表达式' };
      trace({ kind: 'result', title: '观察结果', detail: JSON.stringify(obs), tone: result ? 'ok' : 'deny' });
      if (result) {
        await say(`计算结果是 ${result.value}。过程：${result.expression}。需要我把这个结果写进报价单或继续换算含税价吗？`);
      } else {
        await say('我没能从这句话里提取出明确的计算式。可以换个写法，例如「199 + 249」或「(199 + 249) * 1.15」。');
      }
      trace({ kind: 'final', title: '最终回答', detail: result ? '返回计算结果与推导过程' : '请求更清晰的计算式', tone: 'info' });
      emit({ type: 'phase', phase: 'done' });
      return { status: 'done' };
    }

    if (isKb) {
      plan('识别意图：制度咨询 → search_kb（只读）→ 带引用回答或明确拒答');
      emit({ type: 'phase', phase: 'thinking' });
      bump('准备检索知识库。');
      const query = text.replace(/[？?！!。]/g, ' ').trim().slice(0, 40);
      trace({ kind: 'assistant', title: '模型决定调用工具', detail: `search_kb({ "query": "${query}" })` });
      trace({ kind: 'tool', title: '调用 search_kb', detail: JSON.stringify({ query }), tone: 'info' });
      trace(perm('search_kb'));
      emit({ type: 'phase', phase: 'tool' });
      await wait(300, signal);
      const hit = KB.find((k) => k.keywords.some((kw) => text.includes(kw)));
      trace({
        kind: 'result',
        title: '观察结果',
        detail: JSON.stringify(hit ? { id: hit.id, source: hit.source, text: hit.text } : { hits: 0 }),
        tone: hit ? 'ok' : 'deny',
      });
      if (hit) {
        await say(`根据${hit.source}：${hit.text} [${hit.id}]。以上是现行制度条文，如果与你的订单情况不一致，我可以继续帮你核对订单。`);
      } else {
        await say('现行制度中没有找到足够依据，我不能凭猜测回答。可以换个关键词，或者我帮你转接人工客服。');
      }
      trace({ kind: 'final', title: '最终回答', detail: hit ? '基于引用回答' : '证据不足，明确拒答', tone: 'info' });
      emit({ type: 'phase', phase: 'done' });
      return { status: 'done' };
    }

    plan('未命中工具意图 → 直接回答并引导可用能力');
    emit({ type: 'phase', phase: 'thinking' });
    await say(
      '我是小黑喵工作台的演示 Agent，可以帮你做三类事：① 查询订单与办理退款（写入前会请你确认）；② 做金额与折扣计算；③ 检索退款、发票、退货等制度并给出来源。你可以试试输入「订单 A-1042 能退款吗？」。'
    );
    trace({ kind: 'final', title: '最终回答', detail: '介绍能力并给出示例指令', tone: 'info' });
    emit({ type: 'phase', phase: 'done' });
    return { status: 'done' };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      emit({ type: 'phase', phase: 'stopped' });
      trace({ kind: 'system', title: '运行已停止', detail: '用户取消，未完成的工具不会继续执行', tone: 'deny' });
      return { status: 'stopped' };
    }
    trace({ kind: 'system', title: '运行异常', detail: err instanceof Error ? err.message : String(err), tone: 'deny' });
    emit({ type: 'phase', phase: 'done' });
    return { status: 'done' };
  }
}
