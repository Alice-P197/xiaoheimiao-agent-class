def parse_args(argv, spec):
    values, positionals, errors = {}, [], []
    aliases = {d["alias"]: k for k, d in spec.items() if "alias" in d}
    i = 0
    while i < len(argv):
        tok = argv[i]
        if tok == "--":
            positionals.extend(argv[i + 1 :])
            break
        if not tok.startswith("-") or tok == "-":
            positionals.append(tok)
            i += 1
            continue
        name, value, inline = tok, None, "=" in tok
        if inline:
            name, value = tok.split("=", 1)
        key = name[2:] if name.startswith("--") else aliases.get(name[1:])
        if key not in spec:
            errors.append("未知参数: " + name)
            i += 1
            continue
        kind = spec[key]["type"]
        if kind == "boolean":
            if inline:
                errors.append("布尔参数不接受值: " + key)
            else:
                values[key] = True
            i += 1
            continue
        if not inline:
            nxt = argv[i + 1] if i + 1 < len(argv) else None
            numeric = kind == "number" and nxt is not None and _is_number(nxt)
            if nxt is None or (nxt.startswith("-") and nxt != "-" and not numeric):
                errors.append("缺少参数值: " + key)
                i += 1
                continue
            value = nxt
            i += 2
        else:
            i += 1
        if kind == "number":
            if not _is_number(value):
                errors.append("参数不是数字: " + key)
                continue
            value = float(value) if "." in value else int(value)
        values[key] = value
    return values, positionals, errors


def _is_number(text):
    try:
        float(text)
        return True
    except ValueError:
        return False


spec = {"prompt": {"type": "string", "alias": "p"}, "max": {"type": "number"}, "verbose": {"type": "boolean", "alias": "v"}}
values, positionals, errors = parse_args(["run", "-p", "修复登录", "--max", "-3", "--", "--literal"], spec)
print(f"prompt={values['prompt']} | max={values['max']} | verbose=false | positionals={','.join(positionals)} | errors={len(errors)}")


def diff_lines(old, new):
    dp = [[0] * (len(new) + 1) for _ in range(len(old) + 1)]
    for i in range(len(old) - 1, -1, -1):
        for j in range(len(new) - 1, -1, -1):
            dp[i][j] = dp[i + 1][j + 1] + 1 if old[i] == new[j] else max(dp[i + 1][j], dp[i][j + 1])
    ops, i, j = [], 0, 0
    while i < len(old) and j < len(new):
        if old[i] == new[j]:
            ops.append(("equal", old[i]))
            i, j = i + 1, j + 1
        elif dp[i + 1][j] >= dp[i][j + 1]:
            ops.append(("remove", old[i]))
            i += 1
        else:
            ops.append(("add", new[j]))
            j += 1
    ops.extend(("remove", x) for x in old[i:])
    ops.extend(("add", x) for x in new[j:])
    return ops


ops = diff_lines(["a", "old", "c"], ["a", "new", "c"])
counts = {k: sum(1 for t, _ in ops if t == k) for k in ("add", "remove", "equal")}
print("diff:", ",".join(t for t, _ in ops), f"| added={counts['add']} removed={counts['remove']} unchanged={counts['equal']}")
