#!/usr/bin/env python3
"""小黑喵 Agent 工作台 —— 零第三方依赖的 Python 实现。

同一套架构在浏览器里的 JavaScript 版本见 src/lib/workbenchEngine.ts：
工具注册表 → 权限策略（allow / ask）→ Agent 主循环 → Trace 与 Token 预算。

用法：
    python project/xiaohei_agent.py --demo            # 确定性演示，无需网络与 API Key
    python project/xiaohei_agent.py --demo --deny     # 模拟用户在确认环节拒绝写入
    python project/xiaohei_agent.py --live --task "订单 A-1042 能退款吗？"
        （需要环境变量 OPENAI_API_KEY，可选 OPENAI_BASE_URL / OPENAI_MODEL）

只使用 Python 标准库，支持 Python 3.10+。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass
from typing import Any, Callable


# ---------------------------------------------------------------------------
# 1. 数据与知识库（演示用的“后端”）
# ---------------------------------------------------------------------------

ORDERS: dict[str, dict[str, Any]] = {
    "A-1042": {"orderId": "A-1042", "status": "delivered", "days": 3, "amount": 59, "category": "数码"},
    "B-2088": {"orderId": "B-2088", "status": "delivered", "days": 12, "amount": 299, "category": "家电"},
}

REFUNDS: dict[str, dict[str, Any]] = {}

KB: list[dict[str, Any]] = [
    {
        "id": "refund-time",
        "source": "《退款规则》v3.2 §2.1",
        "keywords": ["到账", "多久", "退款", "退回"],
        "text": "退款到账时间：审核通过后 7 个工作日内原路退回。",
    },
    {
        "id": "invoice",
        "source": "《发票制度》v1.8 §3",
        "keywords": ["发票", "开票"],
        "text": "发票将在订单完成后 3 个工作日内开具并发送到预留邮箱。",
    },
    {
        "id": "refund-rule",
        "source": "《退货规则》v2.4 §1.2",
        "keywords": ["退货", "七天", "7天", "无理由", "条件"],
        "text": "签收后 7 天内可申请无理由退货，生鲜类与已激活的虚拟商品除外。",
    },
]


# ---------------------------------------------------------------------------
# 2. Trace 与用量计量
# ---------------------------------------------------------------------------

@dataclass
class TraceEntry:
    kind: str  # plan | assistant | tool | permission | result | final | system
    title: str
    detail: str = ""
    tone: str = "info"  # ok | ask | deny | info


@dataclass
class Usage:
    prompt_tokens: int = 0
    completion_tokens: int = 0
    turns: int = 0

    @property
    def tokens(self) -> int:
        return self.prompt_tokens + self.completion_tokens

    @property
    def cost(self) -> float:
        # 参考 gpt-4o-mini 量级的价格，仅用于演示成本计量
        return self.prompt_tokens / 1000 * 0.00015 + self.completion_tokens / 1000 * 0.0006


class Tracer:
    """收集 trace 并实时打印，相当于 Harness 里的审计事件流。"""

    def __init__(self, echo: bool = True) -> None:
        self.entries: list[TraceEntry] = []
        self.echo = echo

    def add(self, kind: str, title: str, detail: str = "", tone: str = "info") -> None:
        entry = TraceEntry(kind=kind, title=title, detail=detail, tone=tone)
        self.entries.append(entry)
        if self.echo:
            mark = {"ok": "✓", "ask": "?", "deny": "✗"}.get(tone, "·")
            line = f"  {mark} [{kind}] {title}"
            if detail:
                line += f" — {detail}"
            print(line)


# ---------------------------------------------------------------------------
# 3. 工具实现
# ---------------------------------------------------------------------------

class CalcError(ValueError):
    pass


class _CalcParser:
    """只支持数字、括号与 + - * / 的递归下降解析器，不调用 eval。"""

    def __init__(self, text: str) -> None:
        self.s = text
        self.i = 0

    def parse(self) -> float:
        value = self._expr()
        self._ws()
        if self.i != len(self.s):
            raise CalcError(f"无法解析表达式：{self.s[self.i:]!r}")
        return value

    def _ws(self) -> None:
        while self.i < len(self.s) and self.s[self.i] in " \t":
            self.i += 1

    def _peek(self) -> str:
        self._ws()
        return self.s[self.i] if self.i < len(self.s) else ""

    def _expr(self) -> float:
        value = self._term()
        while True:
            ch = self._peek()
            if ch and ch in "+-":
                self.i += 1
                right = self._term()
                value = value + right if ch == "+" else value - right
            else:
                return value

    def _term(self) -> float:
        value = self._factor()
        while True:
            ch = self._peek()
            if ch and ch in "*/":
                self.i += 1
                right = self._factor()
                if ch == "*":
                    value *= right
                else:
                    if right == 0:
                        raise CalcError("除数不能为 0")
                    value /= right
            else:
                return value

    def _factor(self) -> float:
        ch = self._peek()
        if ch and ch in "+-":
            self.i += 1
            value = self._factor()
            return -value if ch == "-" else value
        if ch == "(":
            self.i += 1
            value = self._expr()
            if self._peek() != ")":
                raise CalcError("括号不匹配")
            self.i += 1
            return value
        start = self.i
        while self.i < len(self.s) and (self.s[self.i].isdigit() or self.s[self.i] == "."):
            self.i += 1
        if start == self.i:
            raise CalcError("此处应为数字")
        return float(self.s[start:self.i])


def _clean_number(value: float) -> int | float:
    rounded = round(value, 6)
    return int(rounded) if rounded == int(rounded) else rounded


def tool_lookup_order(orderId: str) -> dict[str, Any]:
    order = ORDERS.get(orderId.upper())
    if not order:
        return {"error": f"订单 {orderId} 不存在"}
    return dict(order)


def tool_check_policy(category: str, days: int) -> dict[str, Any]:
    return {"eligible": days <= 7, "rule": "7 天无理由退货", "windowDays": 7, "category": category}


def tool_search_kb(query: str) -> dict[str, Any]:
    scored = [(sum(1 for kw in doc["keywords"] if kw in query), -idx, doc) for idx, doc in enumerate(KB)]
    best_hits, _, doc = max(scored, key=lambda item: (item[0], item[1]))
    if best_hits == 0:
        return {"hits": 0}
    return {"id": doc["id"], "source": doc["source"], "text": doc["text"]}


def tool_calculator(expression: str) -> dict[str, Any]:
    try:
        value = _CalcParser(expression.replace("×", "*").replace("÷", "/")).parse()
    except CalcError as exc:
        return {"ok": False, "error": str(exc)}
    return {"ok": True, "value": _clean_number(value), "expression": expression}


def tool_create_refund(orderId: str, amount: float, reason: str) -> dict[str, Any]:
    order = ORDERS.get(orderId.upper())
    if not order:
        return {"ok": False, "error": f"订单 {orderId} 不存在，无法创建退款单"}
    if order["days"] > 7:
        return {"ok": False, "error": f"订单已签收 {order['days']} 天，超出 7 天无理由退货窗口"}
    refund_id = f"R-{order['orderId'].split('-')[-1]}"
    record = {
        "refundId": refund_id,
        "orderId": order["orderId"],
        "amount": amount,
        "reason": reason,
        "status": "created",
        "eta": "3 个工作日内原路退回",
    }
    REFUNDS[refund_id] = record
    return dict(record)


# ---------------------------------------------------------------------------
# 4. 工具注册表、权限策略与参数校验
# ---------------------------------------------------------------------------

@dataclass
class ToolSpec:
    name: str
    description: str
    fn: Callable[..., dict[str, Any]]
    schema: dict[str, Any]
    policy: str  # allow | ask
    risk: str
    validate: Callable[[dict[str, Any]], None]

    def to_openai(self) -> dict[str, Any]:
        return {
            "type": "function",
            "function": {"name": self.name, "description": self.description, "parameters": self.schema},
        }


def _require_str(args: dict[str, Any], key: str) -> None:
    if not isinstance(args.get(key), str) or not args[key].strip():
        raise ValueError(f"参数 {key} 必须是非空字符串")


def _require_number(args: dict[str, Any], key: str) -> None:
    value = args.get(key)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"参数 {key} 必须是数字")


def _validate_lookup(args: dict[str, Any]) -> None:
    _require_str(args, "orderId")


def _validate_policy(args: dict[str, Any]) -> None:
    _require_str(args, "category")
    _require_number(args, "days")


def _validate_kb(args: dict[str, Any]) -> None:
    _require_str(args, "query")


def _validate_calc(args: dict[str, Any]) -> None:
    _require_str(args, "expression")


def _validate_refund(args: dict[str, Any]) -> None:
    _require_str(args, "orderId")
    _require_number(args, "amount")
    if args["amount"] <= 0:
        raise ValueError("参数 amount 必须大于 0")
    _require_str(args, "reason")


TOOLS: dict[str, ToolSpec] = {
    spec.name: spec
    for spec in [
        ToolSpec(
            name="lookup_order",
            description="按订单号查询订单状态、签收天数、实付金额与商品类目",
            fn=tool_lookup_order,
            schema={
                "type": "object",
                "properties": {"orderId": {"type": "string", "description": "订单号，例如 A-1042"}},
                "required": ["orderId"],
            },
            policy="allow",
            risk="只读",
            validate=_validate_lookup,
        ),
        ToolSpec(
            name="check_policy",
            description="核对退款政策：给定商品类目与签收天数，返回是否符合 7 天无理由退货",
            fn=tool_check_policy,
            schema={
                "type": "object",
                "properties": {
                    "category": {"type": "string", "description": "商品类目，例如 数码"},
                    "days": {"type": "integer", "description": "签收天数"},
                },
                "required": ["category", "days"],
            },
            policy="allow",
            risk="只读",
            validate=_validate_policy,
        ),
        ToolSpec(
            name="search_kb",
            description="检索企业制度知识库（退款到账时间、发票、退货条件），返回条文与出处",
            fn=tool_search_kb,
            schema={
                "type": "object",
                "properties": {"query": {"type": "string", "description": "用户的问题或关键词"}},
                "required": ["query"],
            },
            policy="allow",
            risk="只读",
            validate=_validate_kb,
        ),
        ToolSpec(
            name="calculator",
            description="计算四则运算表达式，支持括号与小数，例如 (199 + 249) * 1.15",
            fn=tool_calculator,
            schema={
                "type": "object",
                "properties": {"expression": {"type": "string", "description": "四则运算表达式，只含数字、括号与 + - * /"}},
                "required": ["expression"],
            },
            policy="allow",
            risk="只读",
            validate=_validate_calc,
        ),
        ToolSpec(
            name="create_refund",
            description="为符合退货政策的订单创建退款单（生效写入，执行前必须经过用户确认）",
            fn=tool_create_refund,
            schema={
                "type": "object",
                "properties": {
                    "orderId": {"type": "string", "description": "订单号"},
                    "amount": {"type": "number", "description": "退款金额（元）"},
                    "reason": {"type": "string", "description": "退款原因"},
                },
                "required": ["orderId", "amount", "reason"],
            },
            policy="ask",
            risk="生效写入",
            validate=_validate_refund,
        ),
    ]
}


# ---------------------------------------------------------------------------
# 5. Agent 内核：权限裁决 + 工具执行 + 主循环
# ---------------------------------------------------------------------------

ApprovalFn = Callable[[str, dict[str, Any], str], bool]

SYSTEM_PROMPT = (
    "你是小黑喵工作台的客服 Agent。回答必须基于工具返回的事实，不得编造订单或制度条文。"
    "办理退款时先调用 lookup_order 查询订单，再调用 check_policy 核对政策，"
    "确认符合条件后调用 create_refund；写入类工具会触发人工确认，"
    "如果用户拒绝或工具返回错误，要如实说明未产生任何写入。"
    "涉及制度问题时使用 search_kb 并给出来源；涉及金额计算时使用 calculator。"
)


class Agent:
    def __init__(self, approve: ApprovalFn, tracer: Tracer | None = None, max_turns: int = 8) -> None:
        self.approve = approve
        self.tracer = tracer or Tracer()
        self.max_turns = max_turns
        self.usage = Usage()

    # -- 权限 + 执行 ---------------------------------------------------------

    def call_tool(self, name: str, raw_args: dict[str, Any]) -> dict[str, Any]:
        spec = TOOLS.get(name)
        if spec is None:
            self.tracer.add("permission", "权限判定：deny", f"{name} · 未注册工具 · 拒绝执行", "deny")
            return {"ok": False, "error": f"未知工具 {name}"}

        try:
            spec.validate(raw_args)
        except ValueError as exc:
            self.tracer.add("permission", "参数校验失败", f"{name} · {exc}", "deny")
            return {"ok": False, "error": f"参数不合法：{exc}"}

        if spec.policy == "allow":
            self.tracer.add("permission", "权限判定：allow", f"{name} · {spec.risk} · 自动允许", "ok")
        else:
            self.tracer.add("permission", "等待用户确认：ask", f"{name} · {spec.risk} · 需要人工确认", "ask")
            reason = f"调用 {name} 将产生生效写入，参数：{json.dumps(raw_args, ensure_ascii=False)}"
            allowed = self.approve(name, raw_args, reason)
            if allowed:
                self.tracer.add("permission", "用户已允许执行", f"{name} · {spec.risk}", "ok")
            else:
                self.tracer.add("permission", "用户拒绝执行", f"{name} · {spec.risk}", "deny")
                return {"ok": False, "error": "用户拒绝执行，未产生任何写入"}

        self.tracer.add("tool", f"调用 {name}", json.dumps(raw_args, ensure_ascii=False))
        try:
            observation = spec.fn(**raw_args)
        except Exception as exc:  # 工具异常交给模型处理，而不是让进程崩溃
            observation = {"ok": False, "error": f"工具执行异常：{exc}"}
        self.tracer.add(
            "result",
            "观察结果",
            json.dumps(observation, ensure_ascii=False),
            "deny" if observation.get("error") else "ok",
        )
        return observation

    # -- 确定性演示模式 ------------------------------------------------------

    def _demo_turn(self, plan_chars: int) -> None:
        """演示模式没有真实模型调用，用固定估算模拟每一轮的 Token 消耗。"""
        self.usage.turns += 1
        self.usage.prompt_tokens += 210
        self.usage.completion_tokens += max(12, plan_chars)

    def run_demo(self, task: str) -> str:
        del task  # 演示模式固定走退款剧本；自定义任务请用 --live
        plan = "识别意图：退款申请 → 查询订单 → 核对政策 → 写入前确认 → 生成答复"
        self.tracer.add("assistant", "理解目标并规划", plan)
        self._demo_turn(36)

        order = self.call_tool("lookup_order", {"orderId": "A-1042"})
        if order.get("error"):
            self._demo_turn(48)
            self.tracer.add("final", "最终回答", "未找到订单，引导用户核对订单号", "info")
            return "没有查到订单 A-1042。请确认订单号是否正确，或者提供下单手机号后四位，我再帮你核对。"

        self.tracer.add("assistant", "决定下一步", f"订单已签收 {order['days']} 天，继续调用 check_policy 核对政策")
        self._demo_turn(42)
        policy = self.call_tool("check_policy", {"category": order["category"], "days": order["days"]})
        if not policy.get("eligible"):
            self._demo_turn(40)
            self.tracer.add("final", "最终回答", "不符合退货政策，未调用写入工具", "info")
            return f"订单 {order['orderId']} 已签收 {order['days']} 天，超过 7 天无理由退货窗口，无法直接办理退款。"

        self.tracer.add("assistant", "决定下一步", "符合 7 天无理由退货，准备调用 create_refund（写入前需要确认）")
        self._demo_turn(46)
        args = {"orderId": order["orderId"], "amount": order["amount"], "reason": "七天无理由"}
        refund = self.call_tool("create_refund", args)
        if refund.get("error"):
            self._demo_turn(56)
            self.tracer.add("final", "最终回答", "用户拒绝写入，订单状态未变化", "info")
            return (
                f"已取消退款申请，没有创建任何退款单，订单 {order['orderId']} 保持「已签收」状态。"
                "需要我帮你了解退货条件或转人工客服吗？"
            )
        self._demo_turn(60)
        self.tracer.add("final", "最终回答", "退款单已创建并告知到账时效", "info")
        return (
            f"已为订单 {order['orderId']} 创建退款单（单号 {refund['refundId']}，金额 {order['amount']} 元）。"
            f"审核通过后预计 {refund['eta']}，请留意短信通知。"
        )

    # -- 真实模型模式（OpenAI 兼容 Chat Completions） -------------------------

    def _chat(self, messages: list[dict[str, Any]]) -> dict[str, Any]:
        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("未设置环境变量 OPENAI_API_KEY。演示无需网络请使用 --demo。")
        base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
        payload = {
            "model": model,
            "messages": messages,
            "tools": [spec.to_openai() for spec in TOOLS.values()],
            "tool_choice": "auto",
            "temperature": 0,
        }
        request = urllib.request.Request(
            f"{base_url}/chat/completions",
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                data = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")[:400]
            raise RuntimeError(f"模型接口返回 HTTP {exc.code}：{body}") from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"无法连接模型接口：{exc.reason}") from exc

        usage = data.get("usage") or {}
        self.usage.prompt_tokens += int(usage.get("prompt_tokens") or 0)
        self.usage.completion_tokens += int(usage.get("completion_tokens") or 0)
        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError(f"模型返回为空：{json.dumps(data, ensure_ascii=False)[:300]}")
        return choices[0]["message"]

    def run_live(self, task: str) -> str:
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": task},
        ]
        self.tracer.add("plan", "接收任务", task)

        for turn in range(1, self.max_turns + 1):
            self.usage.turns = turn
            self.tracer.add("assistant", f"第 {turn} 轮：请求模型决策")
            message = self._chat(messages)
            tool_calls = message.get("tool_calls") or []

            assistant_msg: dict[str, Any] = {"role": "assistant", "content": message.get("content") or ""}
            if tool_calls:
                assistant_msg["tool_calls"] = tool_calls
            messages.append(assistant_msg)

            if not tool_calls:
                final = (message.get("content") or "").strip() or "（模型没有返回内容）"
                self.tracer.add("final", "最终回答", f"第 {turn} 轮无工具调用，结束循环", "info")
                return final

            for call in tool_calls:
                fn = call.get("function") or {}
                name = fn.get("name") or ""
                raw = fn.get("arguments") or "{}"
                try:
                    args = json.loads(raw) if isinstance(raw, str) else raw
                    if not isinstance(args, dict):
                        raise ValueError("参数必须是 JSON 对象")
                except (json.JSONDecodeError, ValueError) as exc:
                    self.tracer.add("permission", "参数解析失败", f"{name} · {exc}", "deny")
                    observation: dict[str, Any] = {"ok": False, "error": f"工具参数不是合法 JSON：{exc}"}
                else:
                    observation = self.call_tool(name, args)
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call.get("id", ""),
                        "content": json.dumps(observation, ensure_ascii=False),
                    }
                )

        self.tracer.add("system", "达到最大轮次", f"max_turns={self.max_turns}，停止循环", "deny")
        return "抱歉，这个问题需要的步骤太多，我暂时没能完成。可以补充更多信息后再试一次。"


# ---------------------------------------------------------------------------
# 6. 命令行入口
# ---------------------------------------------------------------------------

def make_approver(auto_yes: bool, auto_deny: bool, echo: bool, auto_label: str) -> ApprovalFn:
    def approve(name: str, args: dict[str, Any], reason: str) -> bool:
        if echo:
            print()
            print(f"  ┌─ 需要你的确认 [{name}] ─────────────────────────────")
            print(f"  │ 原因：{reason}")
            print(f"  │ 写入内容：{json.dumps(args, ensure_ascii=False)}")
        if auto_deny:
            if echo:
                print("  │ 已按 --deny 拒绝执行")
                print("  └────────────────────────────────────────────────────")
            return False
        if auto_yes:
            if echo:
                print(f"  │ {auto_label}")
                print("  └────────────────────────────────────────────────────")
                print()
            return True
        try:
            answer = input("  │ 允许执行？[y/N] ").strip().lower()
        except EOFError:
            answer = ""
        print("  └────────────────────────────────────────────────────")
        print()
        return answer in ("y", "yes")

    return approve


def print_summary(agent: Agent, outcome: str) -> None:
    usage = agent.usage
    print()
    print("─" * 64)
    print("最终回答：")
    print(f"  {outcome}")
    print()
    print("运行摘要：")
    print(f"  轮次：{usage.turns}　估算 Tokens：{usage.tokens}　估算成本：${usage.cost:.4f}")
    print(f"  已创建退款单：{json.dumps(REFUNDS, ensure_ascii=False) if REFUNDS else '无（未发生任何写入）'}")
    print("  权限策略：" + "　".join(f"{s.name}={s.policy}" for s in TOOLS.values()))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="xiaohei_agent.py",
        description="小黑喵 Agent 工作台：带工具调用、权限确认、trace 与成本计量的命令行 Agent。",
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--demo", action="store_true", help="确定性演示模式：无需网络与 API Key（默认行为）")
    mode.add_argument("--live", action="store_true", help="接入 OpenAI 兼容模型（读取 OPENAI_API_KEY 等环境变量）")
    parser.add_argument("--task", default="订单 A-1042 能退款吗？", help="--live 模式下交给 Agent 的任务")
    parser.add_argument("--deny", action="store_true", help="自动拒绝所有需要确认的写入工具（模拟用户拒绝）")
    parser.add_argument("--yes", action="store_true", help="自动允许所有需要确认的写入工具（适合脚本/CI）")
    parser.add_argument("--quiet", action="store_true", help="不打印逐条 trace，只输出最终回答与运行摘要")
    parser.add_argument("--json", action="store_true", help="在结尾额外输出一段可机读的 JSON 结果")
    parser.add_argument("--max-turns", type=int, default=8, help="--live 模式的最大轮次（默认 8）")
    args = parser.parse_args(argv)

    tracer = Tracer(echo=not args.quiet)
    if args.live:
        # 真实模式：默认在终端询问用户；--yes 自动允许，--deny 自动拒绝
        approve = make_approver(
            auto_yes=args.yes and not args.deny,
            auto_deny=args.deny,
            echo=not args.quiet,
            auto_label="已按 --yes 自动允许（去掉 --yes 会在终端询问你）",
        )
    else:
        # 演示模式：默认自动允许，--deny 模拟用户拒绝
        approve = make_approver(
            auto_yes=not args.deny,
            auto_deny=args.deny,
            echo=not args.quiet,
            auto_label="演示模式自动允许（加 --deny 可模拟用户拒绝）",
        )
    agent = Agent(approve=approve, tracer=tracer, max_turns=max(1, args.max_turns))

    try:
        if args.live:
            print(f"任务：{args.task}")
            print(f"模型：{os.environ.get('OPENAI_MODEL', 'gpt-4o-mini')}　接口：{os.environ.get('OPENAI_BASE_URL', 'https://api.openai.com/v1')}")
            print()
            outcome = agent.run_live(args.task)
        else:
            task = "订单 A-1042 能退款吗？"
            print(f"[演示模式] 任务：{task}")
            print("引擎：确定性脚本模拟模型决策（真实模型请加 --live 并设置 OPENAI_API_KEY）")
            print()
            outcome = agent.run_demo(task)
    except RuntimeError as exc:
        print(f"错误：{exc}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("\n已中断，未完成的工具不会继续执行。", file=sys.stderr)
        return 130

    print_summary(agent, outcome)

    if args.json:
        print()
        print(
            json.dumps(
                {
                    "mode": "live" if args.live else "demo",
                    "outcome": outcome,
                    "trace": [asdict(entry) for entry in tracer.entries],
                    "usage": {
                        "prompt_tokens": agent.usage.prompt_tokens,
                        "completion_tokens": agent.usage.completion_tokens,
                        "tokens": agent.usage.tokens,
                        "cost": round(agent.usage.cost, 6),
                        "turns": agent.usage.turns,
                    },
                    "refunds": REFUNDS,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
