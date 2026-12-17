SET_KEYS = {"allow", "ask", "deny", "writableRoots", "PreToolUse", "PostToolUse"}


def merge_value(key, base, nxt):
    if isinstance(base, dict) and isinstance(nxt, dict):
        return merge_objects(base, nxt)
    if isinstance(base, list) and isinstance(nxt, list):
        if key in SET_KEYS:
            return list(dict.fromkeys(base + nxt))
        return list(nxt)
    if isinstance(nxt, dict):
        return merge_objects({}, nxt)
    if isinstance(nxt, list):
        return list(nxt)
    return nxt


def merge_objects(base, nxt):
    out = dict(base)
    for key, value in nxt.items():
        if value is None:
            continue
        out[key] = merge_value(key, out[key], value) if key in out else merge_value(key, None, value)
    return out


def merge_config(layers):
    result = {}
    for layer in layers:
        if isinstance(layer, dict):
            result = merge_objects(result, layer)
    perms = result.get("permissions")
    if isinstance(perms, dict):
        deny = set(perms.get("deny", []))
        perms = dict(perms)
        for key in ("allow", "ask"):
            if key in perms:
                perms[key] = [r for r in perms[key] if r not in deny]
        result["permissions"] = perms
    return result


merged = merge_config([
    {"model": "auto", "permissions": {"allow": ["read_file", "run_tests"], "ask": ["write_file", "run_command"], "deny": ["secrets/**"]}},
    {"permissions": {"deny": ["**/.env"]}},
    {"model": "pro", "permissions": {"deny": ["run_command"]}},
])
p = merged["permissions"]
print("allow:", ",".join(p["allow"]))
print("ask:", ",".join(p["ask"]))
print("deny:", ",".join(p["deny"]))
print("model:", merged["model"])
