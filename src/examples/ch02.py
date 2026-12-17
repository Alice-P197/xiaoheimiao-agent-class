import json
import re

ALLOWED = {"lookup_order", "refund", "escalate"}


def parse_decision(text):
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        return {"action": "escalate", "reason": "输出不是合法 JSON"}
    if not isinstance(data, dict) or data.get("action") not in ALLOWED:
        return {"action": "escalate", "reason": "动作不在白名单内"}
    args = data.get("args", {})
    if not isinstance(args, dict):
        return {"action": "escalate", "reason": "args 必须是对象"}
    return {"action": data["action"], "args": args}


samples = [
    '```json\n{"action":"refund","args":{"orderId":"A-1042"}}\n```',
    '{"action":"delete_all","args":{}}',
    "我想直接退款",
]
for raw in samples:
    d = parse_decision(raw)
    detail = d.get("reason") or ",".join(f"{k}={v}" for k, v in d["args"].items())
    print(f"{d['action']} | {detail}")
