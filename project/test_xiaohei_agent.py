#!/usr/bin/env python3
"""小黑喵 Agent 工作台的离线自测（只用标准库）。

运行：
    python -X utf8 -I project/test_xiaohei_agent.py
"""

from __future__ import annotations

import importlib.util
import io
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("xiaohei_agent", HERE / "xiaohei_agent.py")
assert SPEC and SPEC.loader
agent_mod = importlib.util.module_from_spec(SPEC)
sys.modules["xiaohei_agent"] = agent_mod
SPEC.loader.exec_module(agent_mod)


def run_once(*argv: str) -> tuple[int, str]:
    buffer = io.StringIO()
    with redirect_stdout(buffer):
        code = agent_mod.main(list(argv))
    return code, buffer.getvalue()


class ToolTests(unittest.TestCase):
    def test_calculator(self) -> None:
        self.assertEqual(agent_mod.tool_calculator("(199 + 249) * 1.15"), {"ok": True, "value": 515.2, "expression": "(199 + 249) * 1.15"})
        self.assertEqual(agent_mod.tool_calculator("-2 * (3 + 4)")["value"], -14)
        self.assertEqual(agent_mod.tool_calculator("10 / 2")["value"], 5)
        self.assertFalse(agent_mod.tool_calculator("10 / 0")["ok"])
        self.assertFalse(agent_mod.tool_calculator("2 + nope")["ok"])

    def test_search_kb(self) -> None:
        self.assertEqual(agent_mod.tool_search_kb("退款多久到账？")["id"], "refund-time")
        self.assertEqual(agent_mod.tool_search_kb("发票怎么开")["id"], "invoice")
        self.assertEqual(agent_mod.tool_search_kb("今天天气")["hits"], 0)

    def test_lookup_and_policy(self) -> None:
        order = agent_mod.tool_lookup_order("a-1042")
        self.assertEqual(order["days"], 3)
        self.assertTrue(agent_mod.tool_check_policy(order["category"], order["days"])["eligible"])
        self.assertFalse(agent_mod.tool_check_policy("家电", 12)["eligible"])
        self.assertIn("error", agent_mod.tool_lookup_order("Z-0000"))

    def test_refund_policy_window(self) -> None:
        result = agent_mod.tool_create_refund("B-2088", 299, "测试")
        self.assertFalse(result["ok"])
        self.assertIn("超出", result["error"])
        self.assertNotIn("R-2088", agent_mod.REFUNDS)


class AgentTests(unittest.TestCase):
    def setUp(self) -> None:
        agent_mod.REFUNDS.clear()

    def test_unknown_tool_is_denied(self) -> None:
        agent = agent_mod.Agent(approve=lambda *_: True, tracer=agent_mod.Tracer(echo=False))
        result = agent.call_tool("delete_database", {})
        self.assertFalse(result["ok"])
        self.assertIn("未知工具", result["error"])

    def test_invalid_args_do_not_execute(self) -> None:
        called = {"count": 0}

        def approve(*_: object) -> bool:
            called["count"] += 1
            return True

        agent = agent_mod.Agent(approve=approve, tracer=agent_mod.Tracer(echo=False))
        result = agent.call_tool("create_refund", {"orderId": "A-1042", "amount": -1, "reason": "x"})
        self.assertFalse(result["ok"])
        self.assertEqual(called["count"], 0, "参数不合法时不应进入人工确认")

    def test_ask_tool_requires_approval(self) -> None:
        asked: list[str] = []

        def approve(name: str, args: dict, reason: str) -> bool:
            asked.append(name)
            return True

        agent = agent_mod.Agent(approve=approve, tracer=agent_mod.Tracer(echo=False))
        result = agent.call_tool("create_refund", {"orderId": "A-1042", "amount": 59, "reason": "七天无理由"})
        self.assertEqual(asked, ["create_refund"])
        self.assertEqual(result["refundId"], "R-1042")
        self.assertIn("R-1042", agent_mod.REFUNDS)

    def test_approved_demo_creates_refund(self) -> None:
        code, out = run_once("--demo", "--quiet")
        self.assertEqual(code, 0)
        self.assertIn("R-1042", out)
        self.assertIn("已为订单 A-1042 创建退款单", out)

    def test_denied_demo_writes_nothing(self) -> None:
        code, out = run_once("--demo", "--deny", "--quiet")
        self.assertEqual(code, 0)
        self.assertIn("已取消退款申请", out)
        self.assertIn("未发生任何写入", out)

    def test_json_output_is_machine_readable(self) -> None:
        import json

        code, out = run_once("--demo", "--json", "--quiet")
        self.assertEqual(code, 0)
        payload = json.loads(out[out.index("\n{\n") + 1 :])
        self.assertEqual(payload["mode"], "demo")
        self.assertGreater(payload["usage"]["tokens"], 0)
        self.assertTrue(any(entry["kind"] == "permission" for entry in payload["trace"]))
        self.assertIn("R-1042", payload["refunds"])

    def test_live_without_key_fails_cleanly(self) -> None:
        import os

        saved = os.environ.pop("OPENAI_API_KEY", None)
        try:
            buffer = io.StringIO()
            with redirect_stdout(io.StringIO()):
                try:
                    with redirect_err(buffer):
                        code = agent_mod.main(["--live", "--task", "订单 A-1042 能退款吗？"])
                except SystemExit as exc:  # pragma: no cover
                    code = int(exc.code or 0)
            self.assertEqual(code, 1)
            self.assertIn("OPENAI_API_KEY", buffer.getvalue())
        finally:
            if saved is not None:
                os.environ["OPENAI_API_KEY"] = saved


class redirect_err:
    def __init__(self, target: io.StringIO) -> None:
        self.target = target

    def __enter__(self) -> io.StringIO:
        self._old = sys.stderr
        sys.stderr = self.target
        return self.target

    def __exit__(self, *exc: object) -> None:
        sys.stderr = self._old


if __name__ == "__main__":
    unittest.main(verbosity=2)
