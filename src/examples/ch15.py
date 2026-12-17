import re

POLICY = [
    {"tool": "read_file", "pattern": "src/**", "effect": "allow"},
    {"tool": "read_file", "pattern": "**/.env", "effect": "deny"},
    {"tool": "write_file", "pattern": "src/**", "effect": "ask"},
    {"tool": "write_file", "pattern": "**/*.lock", "effect": "deny"},
    {"tool": "*", "pattern": "secrets/**", "effect": "deny"},
    {"tool": "run_tests", "effect": "allow"},
]


def normalize_path(path):
    out = []
    for part in path.replace("\\", "/").split("/"):
        if part in ("", "."):
            continue
        if part == "..":
            out.pop()
        else:
            out.append(part)
    return "/".join(out)


def glob_to_regex(pattern):
    segments = normalize_path(pattern).split("/")
    source = ""
    for i, seg in enumerate(segments):
        last = i == len(segments) - 1
        if seg == "**":
            source += ".*" if last else "(?:.*/)?"
        else:
            source += "[^/]*".join(re.escape(p) for p in seg.split("*"))
            if not last:
                source += "/"
    return re.compile("^" + source + "$")


def authorize(call, policy):
    path = normalize_path(call["args"]["path"]) if isinstance(call.get("args", {}).get("path"), str) else None
    hits = set()
    for rule in policy:
        if rule["tool"] not in ("*", call["tool"]):
            continue
        if "pattern" in rule:
            if path is None or not glob_to_regex(rule["pattern"]).match(path):
                continue
        hits.add(rule["effect"])
    for effect in ("deny", "ask", "allow"):
        if effect in hits:
            return effect
    return "deny"


cases = [
    ("read_file", "src/../.env"),
    ("read_file", "src/app.js"),
    ("write_file", "src/yarn.lock"),
    ("write_file", "src/app.js"),
    ("run_tests", None),
    ("delete_repo", "src/app.js"),
]
for tool, path in cases:
    call = {"tool": tool, "args": {} if path is None else {"path": path}}
    print(f"{tool} {path or ''} -> {authorize(call, POLICY)}")
