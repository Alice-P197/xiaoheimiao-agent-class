"""小黑喵 Agent 工作台 · 毕业内核（Python 代码栈）

一份文件里装下完整的 BYOK Agent 应用：
  1. 工具注册表：lookup_order / check_policy / search_kb / calculator / create_refund
  2. 权限策略：只读工具自动允许（allow），写入工具必须确认（ask）
  3. 主循环：模型决策 → 工具调用 → 观察写回 → 下一轮或最终回答
  4. 离线自测：不填 Key 时用脚本模型跑通完整退款流程
  5. BYOK 直连：读取 __XHM_CTX__（页面注入的 baseUrl / model / apiKey / task / autoApprove），
     用 Pyodide 的 pyfetch 在浏览器里直接请求你的模型接口

在网页「项目工坊 → 毕业内核」里可以直接编辑并运行；离线自测与 capstone.js 输出一致。
"""
import asyncio
import json
import re

try:
    from pyodide.http import pyfetch  # 仅浏览器内的 Pyodide 提供
except Exception:  # 本地 Python 离线自测不需要网络
    pyfetch = None

CTX = __XHM_CTX__ if '__XHM_CTX__' in globals() else None
DEMO_TASK = "订单 A-1042 能退款吗？"

ORDERS = {
    "A-1042": {"orderId": "A-1042", "status": "delivered", "days": 3, "amount": 59, "category": "数码"},
    "B-2088": {"orderId": "B-2088", "status": "delivered", "days": 12, "amount": 299, "category": "家电"},
}
REFUNDS = {}
KB = [
    {"id": "refund-time", "source": "《退款规则》v3.2 §2.1", "keywords": ["到账", "多久", "退款", "退回"], "text": "退款到账时间：审核通过后 7 个工作日内原路退回。"},
    {"id": "invoice", "source": "《发票制度》v1.8 §3", "keywords": ["发票", "开票"], "text": "发票将在订单完成后 3 个工作日内开具并发送到预留邮箱。"},
    {"id": "refund-rule", "source": "《退货规则》v2.4 §1.2", "keywords": ["退货", "七天", "7天", "无理由", "条件"], "text": "签收后 7 天内可申请无理由退货，生鲜类与已激活的虚拟商品除外。"},
]
POLICY = {
    "lookup_order": ("allow", "只读"),
    "check_policy": ("allow", "只读"),
    "search_kb": ("allow", "只读"),
    "calculator": ("allow", "只读"),
    "create_refund": ("ask", "生效写入"),
}

SYSTEM_PROMPT = (
    "你是小黑喵工作台的客服 Agent。回答必须基于工具返回的事实，不得编造订单或制度条文。"
    "办理退款时先调用 lookup_order 查询订单，再调用 check_policy 核对政策，"
    "确认符合条件后调用 create_refund；写入类工具会触发人工确认，"
    "如果用户拒绝或工具返回错误，要如实说明未产生任何写入。"
    "涉及制度问题时使用 search_kb 并给出来源；涉及金额计算时使用 calculator。"
)

TOOLS = [
    {"type": "function", "function": {
        "name": "lookup_order", "description": "按订单号查询订单状态、签收天数、实付金额与商品类目",
        "parameters": {"type": "object", "properties": {"orderId": {"type": "string"}}, "required": ["orderId"]}}},
    {"type": "function", "function": {
        "name": "check_policy", "description": "核对退款政策：给定商品类目与签收天数，返回是否符合 7 天无理由退货",
        "parameters": {"type": "object", "properties": {"category": {"type": "string"}, "days": {"type": "number"}}, "required": ["category", "days"]}}},
    {"type": "function", "function": {
        "name": "search_kb", "description": "检索企业制度知识库（退款到账时间、发票、退货条件），返回条文与出处",
        "parameters": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}}},
    {"type": "function", "function": {
        "name": "calculator", "description": "计算四则运算表达式，例如 (199 + 249) * 1.15",
        "parameters": {"type": "object", "properties": {"expression": {"type": "string"}}, "required": ["expression"]}}},
    {"type": "function", "function": {
        "name": "create_refund", "description": "为符合退货政策的订单创建退款单（生效写入，执行前必须经过用户确认）",
        "parameters": {"type": "object", "properties": {"orderId": {"type": "string"}, "amount": {"type": "number"}, "reason": {"type": "string"}}, "required": ["orderId", "amount", "reason"]}}},
]


def j(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


# ---------- 工具实现 ----------

def _calc(text):
    s = text.replace("×", "*").replace("÷", "/")
    pos = [0]

    def peek():
        while pos[0] < len(s) and s[pos[0]] in " \t":
            pos[0] += 1
        return s[pos[0]] if pos[0] < len(s) else ""

    def factor():
        ch = peek()
        if ch and ch in "+-":
            pos[0] += 1
            v = factor()
            return -v if ch == "-" else v
        if ch == "(":
            pos[0] += 1
            v = expr()
            if peek() != ")":
                raise ValueError("括号不匹配")
            pos[0] += 1
            return v
        start = pos[0]
        while pos[0] < len(s) and (s[pos[0]].isdigit() or s[pos[0]] == "."):
            pos[0] += 1
        if start == pos[0]:
            raise ValueError("此处应为数字")
        return float(s[start:pos[0]])

    def term():
        v = factor()
        while True:
            ch = peek()
            if ch and ch in "*/":
                pos[0] += 1
                r = factor()
                if ch == "*":
                    v *= r
                else:
                    if r == 0:
                        raise ValueError("除数不能为 0")
                    v /= r
            else:
                return v

    def expr():
        v = term()
        while True:
            ch = peek()
            if ch and ch in "+-":
                pos[0] += 1
                r = term()
                v = v + r if ch == "+" else v - r
            else:
                return v

    if not s.strip():
        raise ValueError("表达式为空")
    value = expr()
    if peek() != "":
        raise ValueError("无法解析表达式")
    value = round(value, 6)
    return int(value) if value == int(value) else value


def run_tool(name, args):
    def bad(message):
        return {"ok": False, "error": "参数不合法：" + message}

    if name == "lookup_order":
        oid = args.get("orderId")
        if not isinstance(oid, str) or not oid.strip():
            return bad("orderId 必须是非空字符串")
        order = ORDERS.get(oid.strip().upper())
        return dict(order) if order else {"ok": False, "error": f"订单 {oid} 不存在"}
    if name == "check_policy":
        category, days = args.get("category"), args.get("days")
        if not isinstance(category, str) or not category.strip():
            return bad("category 必须是非空字符串")
        if isinstance(days, bool) or not isinstance(days, (int, float)):
            return bad("days 必须是数字")
        return {"eligible": days <= 7, "rule": "7 天无理由退货", "windowDays": 7, "category": category}
    if name == "search_kb":
        query = args.get("query")
        if not isinstance(query, str) or not query.strip():
            return bad("query 必须是非空字符串")
        best, hits = None, 0
        for doc in KB:
            count = sum(1 for kw in doc["keywords"] if kw in query)
            if count > hits:
                best, hits = doc, count
        if best is None:
            return {"hits": 0}
        return {"id": best["id"], "source": best["source"], "text": best["text"]}
    if name == "calculator":
        expression = args.get("expression")
        if not isinstance(expression, str) or not expression.strip():
            return bad("expression 必须是非空字符串")
        try:
            return {"ok": True, "value": _calc(expression), "expression": expression}
        except ValueError as exc:
            return {"ok": False, "error": str(exc)}
    if name == "create_refund":
        oid, amount, reason = args.get("orderId"), args.get("amount"), args.get("reason")
        if not isinstance(oid, str) or not oid.strip():
            return bad("orderId 必须是非空字符串")
        if isinstance(amount, bool) or not isinstance(amount, (int, float)) or amount <= 0:
            return bad("amount 必须是大于 0 的数字")
        if not isinstance(reason, str) or not reason.strip():
            return bad("reason 必须是非空字符串")
        order = ORDERS.get(oid.strip().upper())
        if not order:
            return {"ok": False, "error": f"订单 {oid} 不存在，无法创建退款单"}
        if order["days"] > 7:
            return {"ok": False, "error": f"订单已签收 {order['days']} 天，超出 7 天无理由退货窗口"}
        refund_id = "R-" + order["orderId"].split("-")[-1]
        record = {"refundId": refund_id, "orderId": order["orderId"], "amount": amount, "reason": reason,
                  "status": "created", "eta": "3 个工作日内原路退回"}
        REFUNDS[refund_id] = record
        return dict(record)
    return {"ok": False, "error": "未知工具 " + name}


# ---------- 权限裁决 + 人工确认 ----------

async def handle_tool(name, args):
    if args is None:
        print(f"[permission] deny · {name} · 参数不是合法 JSON 对象")
        return {"ok": False, "error": "工具参数不是合法的 JSON 对象"}
    spec = POLICY.get(name)
    if spec is None:
        print(f"[permission] deny · {name} · 未注册工具")
        return {"ok": False, "error": "未知工具 " + name}
    policy, risk = spec
    if policy == "ask":
        print(f"[permission] ask · {name} · {risk} · 需要确认")
        allowed = bool(CTX.get("autoApprove", True)) if CTX else True
        print(f"[approval] {name} {j(args)} → {'已允许' if allowed else '已拒绝'}")
        if not allowed:
            print(f"[permission] deny · 用户拒绝执行 {name}")
            return {"ok": False, "error": "用户拒绝执行，未产生任何写入"}
        print(f"[permission] allow · 用户已允许 {name}")
    else:
        print(f"[permission] allow · {name} · {risk} · 自动允许")
    return run_tool(name, args)


# ---------- 模型调用：脚本模型（离线） / 真实模型（BYOK） ----------

def scripted_model(turn, messages):
    usage = {"prompt_tokens": 200, "completion_tokens": 56}
    if turn == 1:
        text = messages[-1]["content"]
        match = re.search(r"[A-Za-z]-\d{3,}", text)
        order_id = match.group(0).upper() if match else "A-1042"
        call = {"id": "call_1", "type": "function", "function": {"name": "lookup_order", "arguments": j({"orderId": order_id})}}
        return {"content": "", "tool_calls": [call], "usage": usage}
    if turn == 2:
        order = json.loads(messages[-1]["content"])
        call = {"id": "call_2", "type": "function", "function": {"name": "check_policy", "arguments": j({"category": order["category"], "days": order["days"]})}}
        return {"content": "", "tool_calls": [call], "usage": usage}
    if turn == 3:
        order = next(json.loads(m["content"]) for m in messages if m.get("role") == "tool" and '"amount"' in m["content"])
        call = {"id": "call_3", "type": "function", "function": {"name": "create_refund", "arguments": j({"orderId": order["orderId"], "amount": order["amount"], "reason": "七天无理由"})}}
        return {"content": "", "tool_calls": [call], "usage": usage}
    tool_results = [m["content"] for m in messages if m.get("role") == "tool"]
    order_id, amount = "A-1042", 59
    match = re.search(r'"orderId":"([^"]+)"', tool_results[0] if tool_results else "")
    if match:
        order_id = match.group(1)
        amount = ORDERS.get(order_id, {}).get("amount", amount)
    refund = next((json.loads(t) for t in reversed(tool_results) if "refundId" in t), None)
    if refund:
        answer = (f"已为订单 {order_id} 创建退款单（单号 {refund['refundId']}，金额 {amount} 元）。"
                  "审核通过后预计 3 个工作日内原路退回，请留意短信通知。")
    elif any("未产生任何写入" in t for t in tool_results):
        answer = f"已取消退款申请，没有创建任何退款单，订单 {order_id} 保持「已签收」状态。"
    elif any("超出" in t for t in tool_results):
        answer = f"订单 {order_id} 已超过 7 天无理由退货窗口，无法直接办理退款。"
    else:
        answer = f"订单 {order_id} 暂时无法办理退款，请核对订单信息或联系人工客服。"
    return {"content": answer, "tool_calls": [], "usage": usage}


async def call_model(messages, turn):
    if not CTX:
        return scripted_model(turn, messages)
    if pyfetch is None:
        raise RuntimeError("当前 Python 运行环境不支持浏览器内直连")
    body = {"model": CTX["model"], "messages": messages, "tools": TOOLS, "tool_choice": "auto", "temperature": 0}
    try:
        resp = await pyfetch(CTX["baseUrl"].rstrip("/") + "/chat/completions", method="POST",
                             headers={"Content-Type": "application/json", "Authorization": "Bearer " + CTX["apiKey"]},
                             body=json.dumps(body, ensure_ascii=False))
    except Exception:
        raise RuntimeError("无法连接模型接口：请检查网络、Base URL 与跨域（CORS）设置")
    text = await resp.string()
    if resp.status != 200:
        raise RuntimeError(f"模型接口返回 {resp.status}：{text[:240]}")
    data = json.loads(text)
    message = data["choices"][0]["message"]
    return {"content": message.get("content") or "", "tool_calls": message.get("tool_calls") or [], "usage": data.get("usage")}


def token_count(usage, messages, result):
    if usage and (usage.get("total_tokens") or usage.get("prompt_tokens") is not None):
        return int(usage.get("total_tokens") or (usage.get("prompt_tokens", 0) + usage.get("completion_tokens", 0)))
    payload = j(messages) + result.get("content", "") + j(result.get("tool_calls") or [])
    return max(1, len(payload) // 2)


# ---------- 主循环 ----------

async def main():
    task = CTX["task"] if CTX and CTX.get("task") else DEMO_TASK
    mode = f"BYOK {CTX['model']} · {CTX['baseUrl']}" if CTX else "离线自测 · 脚本模型"
    print(f"[mode] {mode}")
    print(f"[plan] task: {task}")
    messages = [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": task}]
    total_tokens, turns, final = 0, 0, ""
    for turn in range(1, 7):
        turns = turn
        result = await call_model(messages, turn)
        total_tokens += token_count(result.get("usage"), messages, result)
        calls = result.get("tool_calls") or []
        if not calls:
            final = (result.get("content") or "").strip() or "（模型没有返回内容）"
            print(f"[turn {turn}] 模型给出最终回答")
            break
        messages.append({"role": "assistant", "content": result.get("content") or "", "tool_calls": calls})
        for idx, call in enumerate(calls, 1):
            name = call["function"]["name"]
            raw = call["function"].get("arguments") or "{}"
            print(f"[turn {turn}] 模型决定调用工具: {name}({raw})")
            try:
                args = json.loads(raw)
                if not isinstance(args, dict):
                    args = None
            except Exception:
                args = None
            observation = await handle_tool(name, args)
            print(f"[tool] {name} → {j(observation)}")
            messages.append({"role": "tool", "tool_call_id": call.get("id", f"call_{idx}"), "content": j(observation)})
    else:
        final = "已达到最大轮次（6 轮），任务还没有完成。"
        print("[limit] 达到最大轮次（6 轮）")
    print(f"[final] {final}")
    print(f"[usage] turns={turns} tokens={total_tokens}")


try:
    asyncio.run(main())
except Exception as exc:
    print(f"[error] {type(exc).__name__}: {exc}")
