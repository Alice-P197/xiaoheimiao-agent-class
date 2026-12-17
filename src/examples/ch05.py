TOOLS = {
    "lookup_order": lambda a: {"status": "delivered"},
    "check_policy": lambda a: {"eligible": a["days"] <= 7},
}
SCRIPT = [
    {"call": "lookup_order", "args": {"id": "A-1042"}},
    {"call": "check_policy", "args": {"days": 3}},
    {"say": "符合 7 天无理由退货"},
]


def fmt(value):
    if value is True:
        return "true"
    if value is False:
        return "false"
    return str(value)


def run_agent():
    seen, trace = set(), []
    for turn, step in enumerate(SCRIPT, start=1):
        if "call" not in step:
            trace.append(f"turn {turn} final -> {step['say']}")
            return trace, "final"
        name, args = step["call"], step["args"]
        sig = name + ":" + repr(sorted(args.items()))
        if sig in seen:
            trace.append(f"turn {turn} stuck -> {name}")
            return trace, "stuck"
        seen.add(sig)
        obs = TOOLS[name](args)
        detail = " ".join(f"{k}={fmt(v)}" for k, v in obs.items())
        trace.append(f"turn {turn} {name} -> {detail}")
    return trace, "max_turns"


trace, stopped = run_agent()
print("\n".join(trace))
print("stopped=" + stopped)
