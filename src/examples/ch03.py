def parse_sse(chunks):
    buf, events = "", []
    for chunk in chunks:
        buf += chunk
        while "\n\n" in buf:
            block, buf = buf.split("\n\n", 1)
            data = []
            for line in block.splitlines():
                if line.startswith("data:"):
                    data.append(line[5:].lstrip(" "))
            if data:
                events.append("\n".join(data))
    return events


events = parse_sse(
    ['data: {"delta":"你"}\n\ndata: {"del', 'ta":"好"}\n\ndata: [DONE]\n\n']
)
print("events:", " | ".join(events))


def calc_cost(inp, cached, out, price=(2.0, 0.5, 8.0)):
    return ((inp - cached) * price[0] + cached * price[1] + out * price[2]) / 1_000_000


cost = calc_cost(120_000, 40_000, 2_000)
print(f"cost: ${cost:.3f}")
