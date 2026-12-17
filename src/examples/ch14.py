INITIAL = {"phase": "idle", "turn": 0, "pending": 0}
ACTIVE = {"idle", "thinking", "awaiting_permission", "executing"}


def transition(state, event, **data):
    phase = state["phase"]
    if event == "RESET":
        return dict(INITIAL)
    if phase not in ACTIVE:
        return state
    if event == "CANCEL":
        return {**state, "phase": "cancelled", "pending": 0}
    if event == "START" and phase == "idle":
        return {**state, "phase": "thinking", "turn": 1}
    if phase == "thinking":
        if event == "TOOL_CALLS" and data["count"] > 0:
            nxt = "awaiting_permission" if data.get("needs_permission") else "executing"
            return {**state, "phase": nxt, "pending": data["count"]}
        if event == "FINAL":
            return {**state, "phase": "done", "pending": 0}
    if phase == "awaiting_permission":
        if event == "APPROVE":
            return {**state, "phase": "executing"}
        if event == "DENY":
            return {**state, "phase": "thinking", "pending": 0}
    if phase == "executing" and event == "TOOLS_DONE":
        return {**state, "phase": "thinking", "turn": state["turn"] + 1, "pending": 0}
    return state


state = dict(INITIAL)
events = [
    ("START", {}),
    ("TOOL_CALLS", {"count": 1, "needs_permission": True}),
    ("APPROVE", {}),
    ("TOOLS_DONE", {}),
    ("FINAL", {}),
]
path = [state["phase"]]
for name, data in events:
    state = transition(state, name, **data)
    path.append(state["phase"])
print(" -> ".join(path))
print("turns=" + str(state["turn"]), "pending=" + str(state["pending"]))
