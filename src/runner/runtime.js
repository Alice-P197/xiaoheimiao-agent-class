/* AgentLab runtime: deterministic building blocks injected into every lab sandbox. */
(function (global) {
  /**
   * MockLLM — a scripted stand-in for a chat model.
   * Pass an array of steps, or a function ({ messages, tools, turn, calls }) => step.
   * Step shapes:
   *   'final text'                                  → final answer
   *   { say: 'text' }                               → final answer
   *   { call: 'tool_name', args: { ... } }          → one tool call
   *   { calls: [{ name, args }, ...] }              → parallel tool calls
   */
  class MockLLM {
    constructor(script) {
      this.script = script;
      this.calls = 0;
      this.seen = [];
    }

    async chat(input = {}) {
      this.calls += 1;
      const turn = input.turn == null ? this.calls : input.turn;
      const ctx = { ...input, turn, calls: this.calls };
      this.seen.push(ctx);

      let step;
      if (typeof this.script === 'function') {
        step = await this.script(ctx);
      } else {
        const index = Math.min(turn - 1, this.script.length - 1);
        step = this.script[index];
      }

      if (typeof step === 'string') return { content: step, toolCalls: [] };
      if (!step || typeof step !== 'object') return { content: '', toolCalls: [] };

      let toolCalls = [];
      if (step.call) {
        toolCalls = [
          {
            id: step.id || 'call_' + turn,
            name: step.call,
            args: step.args || {},
          },
        ];
      } else if (Array.isArray(step.calls)) {
        toolCalls = step.calls.map((c, i) => ({
          id: c.id || 'call_' + turn + '_' + i,
          name: c.name,
          args: c.args || {},
        }));
      }

      return { content: step.say != null ? step.say : step.content || '', toolCalls };
    }
  }

  /**
   * Agent — a compact reference loop used in readings and free experiments.
   * tools: [{ name, description, schema, execute(args, ctx) }].
   */
  class Agent {
    constructor({ name = 'agent', system = '', llm, tools = [], maxTurns = 8, onEvent = function () {} } = {}) {
      this.name = name;
      this.system = system;
      this.llm = llm;
      this.tools = tools;
      this.maxTurns = maxTurns;
      this.onEvent = onEvent;
    }

    async run(task) {
      const registry = {};
      for (const t of this.tools) registry[t.name] = t;

      const messages = [];
      if (this.system) messages.push({ role: 'system', content: this.system });
      messages.push({ role: 'user', content: task });

      const trace = [];
      for (let turn = 1; turn <= this.maxTurns; turn++) {
        this.onEvent({ type: 'turn_start', turn });
        const res = await this.llm.chat({ messages: messages.slice(), tools: this.tools, turn });
        const toolCalls = res.toolCalls || [];
        messages.push({ role: 'assistant', content: res.content || '', toolCalls });
        trace.push({ turn, role: 'assistant', content: res.content || '', toolCalls });
        this.onEvent({ type: 'assistant', turn, response: res });

        if (toolCalls.length === 0) {
          return { answer: res.content || '', messages, trace, turns: turn, stopped: 'final' };
        }

        for (const call of toolCalls) {
          const tool = registry[call.name];
          let result;
          if (!tool) {
            result = { ok: false, error: '未知工具: ' + call.name };
          } else {
            try {
              const output = await tool.execute(call.args || {}, { messages, turn });
              result =
                output && typeof output === 'object' && 'ok' in output
                  ? output
                  : { ok: true, data: output };
            } catch (err) {
              result = { ok: false, error: err && err.message ? err.message : String(err) };
            }
          }
          messages.push({ role: 'tool', toolCallId: call.id, name: call.name, content: JSON.stringify(result) });
          trace.push({ turn, role: 'tool', name: call.name, args: call.args || {}, result });
          this.onEvent({ type: 'tool_result', turn, name: call.name, result });
        }
      }

      return { answer: null, messages, trace, turns: this.maxTurns, stopped: 'max_turns' };
    }
  }

  global.MockLLM = MockLLM;
  global.Agent = Agent;
})(typeof globalThis !== 'undefined' ? globalThis : window);
