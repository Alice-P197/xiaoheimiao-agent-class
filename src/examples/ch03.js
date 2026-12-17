function parseSse(chunks) {
  let buf = '';
  const events = [];
  for (const chunk of chunks) {
    buf += chunk;
    while (buf.includes('\n\n')) {
      const i = buf.indexOf('\n\n');
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const data = block
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).replace(/^ /, ''));
      if (data.length) events.push(data.join('\n'));
    }
  }
  return events;
}

const events = parseSse(['data: {"delta":"你"}\n\ndata: {"del', 'ta":"好"}\n\ndata: [DONE]\n\n']);
console.log('events:', events.join(' | '));

function calcCost(inp, cached, out, price = [2.0, 0.5, 8.0]) {
  return ((inp - cached) * price[0] + cached * price[1] + out * price[2]) / 1_000_000;
}

const cost = calcCost(120_000, 40_000, 2_000);
console.log(`cost: $${cost.toFixed(3)}`);
