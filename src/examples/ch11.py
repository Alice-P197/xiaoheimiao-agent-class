def run_graph(nodes, edges, start, max_steps=10):
    state, path, current = {}, [], start
    while current != "END":
        if len(path) >= max_steps:
            return "max_steps", state, path
        state = {**state, **nodes[current](state)}
        path.append(current)
        nxt = edges[current]
        current = nxt(state) if callable(nxt) else nxt
    return "done", state, path


nodes = {
    "draft": lambda s: {"revisions": s.get("revisions", 0) + 1},
    "review": lambda s: {"score": min(10, s["revisions"] * 4 + 2)},
}
edges = {
    "draft": "review",
    "review": lambda s: "END" if s["score"] >= 8 else "draft",
}
status, state, path = run_graph(nodes, edges, "draft")
print("status:", status)
print("path:", ">".join(path))
print("final score:", state["score"], "| steps:", len(path))
