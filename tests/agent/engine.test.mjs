import test from "node:test";
import assert from "node:assert/strict";
import { runTask } from "../../packages/agent-engine/dist/index.js";
const complete = (calls, content = null) => ({
  type: "turn.complete",
  finish: calls ? "tool_calls" : "stop",
  message: {
    role: "assistant",
    content,
    ...(calls ? { tool_calls: calls } : {}),
  },
});
const call = (id, name, args) => ({
  id,
  type: "function",
  function: { name, arguments: JSON.stringify(args) },
});
test("engine performs serial read tools and preserves exact call/result order", async () => {
  const requests = [],
    invocations = [],
    events = [];
  const model = {
    async *streamTurn(request) {
      requests.push(structuredClone(request));
      if (requests.length === 1)
        yield complete([
          call("one", "workspace_list", {}),
          call("two", "workspace_read", { path: "a.ts" }),
        ]);
      else {
        yield { type: "text.delta", text: "Answer" };
        yield complete(null, "Answer");
      }
    },
  };
  await runTask(
    {
      model: "model",
      prompt: "Explain",
      contextCharacters: 24000,
      maxOutputTokens: 1024,
    },
    {
      model,
      tools: {
        async invoke(name, args) {
          invocations.push([name, args]);
          return {
            untrusted_context: true,
            source: { path: "a.ts" },
            content: "data",
          };
        },
      },
      beforeRound() {},
      emit(e) {
        events.push(e);
      },
      redact: (x) => x,
    },
    new AbortController().signal,
  );
  assert.equal(requests.length, 2);
  assert.equal(invocations.length, 2);
  assert.deepEqual(
    requests[1].messages.slice(-3).map((x) => x.role),
    ["assistant", "tool", "tool"],
  );
  assert.deepEqual(
    requests[1].messages.slice(-2).map((x) => x.tool_call_id),
    ["one", "two"],
  );
  assert.ok(events.some((e) => e.type === "assistant.delta"));
});
test("unknown/invalid tools fail before any call; repeated IDs and exhausted context fail", async () => {
  let calls = 0;
  for (const bad of [
    call("x", "terminal_exec", {}),
    call("x", "workspace_read", { path: "a", command: "rm" }),
    call("x", "workspace_search", { query: 4 }),
  ]) {
    const ports = {
      model: {
        async *streamTurn() {
          yield complete([call("valid", "workspace_list", {}), bad]);
        },
      },
      tools: {
        async invoke() {
          calls++;
          return {};
        },
      },
      beforeRound() {},
      emit() {},
      redact: (x) => x,
    };
    await assert.rejects(
      runTask(
        {
          model: "m",
          prompt: "x",
          contextCharacters: 24000,
          maxOutputTokens: 1024,
        },
        ports,
        new AbortController().signal,
      ),
    );
  }
  assert.equal(calls, 0);
  const ports = {
    model: {
      async *streamTurn() {
        yield complete([call("repeat", "workspace_read", { path: "a" })]);
      },
    },
    tools: {
      async invoke() {
        calls++;
        return { content: "x".repeat(10000) };
      },
    },
    beforeRound() {},
    emit() {},
    redact: (x) => x,
  };
  await assert.rejects(
    runTask(
      {
        model: "m",
        prompt: "x",
        contextCharacters: 8000,
        maxOutputTokens: 1024,
      },
      ports,
      new AbortController().signal,
    ),
    /context_limit/,
  );
  await assert.rejects(
    runTask(
      {
        model: "m",
        prompt: "x",
        contextCharacters: 24000,
        maxOutputTokens: 1024,
      },
      ports,
      new AbortController().signal,
    ),
    /invalid_model_response/,
  );
});
test("cancelled or incomplete model rounds cannot invoke tools", async () => {
  let calls = 0;
  const c = new AbortController();
  const ports = {
    model: {
      async *streamTurn() {
        yield { type: "text.delta", text: "partial" };
        c.abort();
      },
    },
    tools: {
      async invoke() {
        calls++;
      },
    },
    beforeRound() {},
    emit() {},
    redact: (x) => x,
  };
  await assert.rejects(
    runTask(
      {
        model: "m",
        prompt: "x",
        contextCharacters: 24000,
        maxOutputTokens: 1024,
      },
      ports,
      c.signal,
    ),
  );
  assert.equal(calls, 0);
});
test("engine enforces total-call and round limits with fresh valid IDs", async () => {
  for (const perTurn of [1, 4]) {
    let rounds = 0,
      calls = 0;
    const ports = {
      model: {
        async *streamTurn() {
          rounds++;
          yield complete(
            Array.from({ length: perTurn }, (_, i) =>
              call("round-" + rounds + "-" + i, "workspace_list", {}),
            ),
          );
        },
      },
      tools: {
        async invoke() {
          calls++;
          return { untrusted_context: true, entries: [] };
        },
      },
      beforeRound() {},
      emit() {},
      redact: (x) => x,
    };
    await assert.rejects(
      runTask(
        {
          model: "m",
          prompt: "inspect",
          contextCharacters: 24000,
          maxOutputTokens: 1024,
        },
        ports,
        new AbortController().signal,
      ),
      /limit_exceeded/,
    );
    assert.equal(rounds, perTurn === 1 ? 6 : 4);
    assert.equal(calls, perTurn === 1 ? 6 : 12);
  }
});
