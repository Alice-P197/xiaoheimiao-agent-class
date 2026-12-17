def initial():
    return {"status": "idle", "messages": [], "draft": "", "pending": None}


def reduce_state(state, action, **data):
    kind, status = action, state["status"]
    if kind == "RESET":
        return initial()
    active = ("streaming", "awaiting_permission", "tool_running")
    if kind == "CANCEL" and status in active:
        return {**state, "status": "cancelled", "draft": "", "pending": None}
    if kind == "SEND" and status in ("idle", "done", "error", "cancelled"):
        msgs = state["messages"] + [{"role": "user", "content": data["text"]}]
        return {**state, "status": "streaming", "messages": msgs, "draft": "", "pending": None}
    if kind == "DELTA" and status == "streaming":
        return {**state, "draft": state["draft"] + data["text"]}
    if kind == "ASSISTANT_DONE" and status == "streaming":
        msgs = state["messages"] + [{"role": "assistant", "content": state["draft"]}]
        if data.get("tool"):
            return {**state, "status": "awaiting_permission", "messages": msgs, "draft": "", "pending": data["tool"]}
        return {**state, "status": "done", "messages": msgs, "draft": "", "pending": None}
    if kind == "APPROVE" and status == "awaiting_permission":
        return {**state, "status": "tool_running"}
    if kind == "TOOL_RESULT" and status == "tool_running":
        msgs = state["messages"] + [{"role": "tool", "name": state["pending"]["name"], "content": data["content"]}]
        return {**state, "status": "streaming", "messages": msgs, "pending": None}
    return state


state = initial()
steps = [
    ("SEND", {"text": "查订单 A-1"}),
    ("DELTA", {"text": "我先查一下。"}),
    ("ASSISTANT_DONE", {"tool": {"name": "lookup"}}),
    ("APPROVE", {}),
    ("TOOL_RESULT", {"content": '{"status":"delivered"}'}),
    ("DELTA", {"text": "已签收。"}),
    ("ASSISTANT_DONE", {}),
]
statuses = [state["status"]]
for action, data in steps:
    state = reduce_state(state, action, **data)
    statuses.append(state["status"])
print(" -> ".join(statuses))
print("messages:", len(state["messages"]), "| draft_len:", len(state["draft"]))
