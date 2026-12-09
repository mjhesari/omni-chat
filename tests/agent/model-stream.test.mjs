import test from "node:test";
import assert from "node:assert/strict";
import { parseAgentTurn } from "../../packages/omniroute-client/dist/tools.js";
const frame = (delta, finish_reason = null) =>
  `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] })}\r\n\r\n`;
function body(text) {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += 3)
        c.enqueue(bytes.slice(i, i + 3));
      c.close();
    },
  });
}
async function turn(text) {
  const values = [];
  for await (const x of parseAgentTurn(body(text))) values.push(x);
  return values;
}
const call = (index, id, name, args) => ({
  index,
  ...(id ? { id, type: "function" } : {}),
  function: { ...(name ? { name } : {}), arguments: args },
});
test("complete fragmented multilingual tool turns preserve calls and finish only after DONE", async () => {
  const values = await turn(
    frame({ role: "assistant", content: "سلام" }) +
      frame({
        tool_calls: [
          call(0, "a", "workspace_read", '{"pa'),
          call(1, "b", "workspace_search", '{"query":"hello"}'),
        ],
      }) +
      frame(
        { tool_calls: [call(0, null, null, 'th":"app.ts"}')] },
        "tool_calls",
      ) +
      "data: [DONE]\r\n\r\n",
  );
  const last = values.at(-1);
  assert.equal(last.type, "turn.complete");
  assert.equal(last.message.content, "سلام");
  assert.deepEqual(
    last.message.tool_calls.map((x) => [
      x.id,
      x.function.name,
      JSON.parse(x.function.arguments),
    ]),
    [
      ["a", "workspace_read", { path: "app.ts" }],
      ["b", "workspace_search", { query: "hello" }],
    ],
  );
});
test("truncation, duplicate IDs, legacy calls, invalid arguments and provider extensions fail closed", async () => {
  const valid = frame(
    { tool_calls: [call(0, "a", "workspace_read", '{"path":"a"}')] },
    "tool_calls",
  );
  for (const text of [
    valid,
    frame({ content: "x" }) + "data: [DONE]\n\n",
    frame({ tool_calls: [call(0, "a", "workspace_read", "{")] }, "tool_calls") +
      "data: [DONE]\n\n",
    frame(
      {
        tool_calls: [
          call(0, "same", "workspace_read", "{}"),
          call(1, "same", "workspace_read", "{}"),
        ],
      },
      "tool_calls",
    ) + "data: [DONE]\n\n",
    frame({ function_call: { name: "exec" } }, "function_call") +
      "data: [DONE]\n\n",
    frame(
      {
        tool_calls: [
          call(
            0,
            "oversize",
            "workspace_read",
            JSON.stringify({ path: "x".repeat(16001) }),
          ),
        ],
      },
      "tool_calls",
    ) + "data: [DONE]\n\n",
    frame(
      {
        tool_calls: [
          { ...call(0, "a", "workspace_read", "{}"), signature: "opaque" },
        ],
      },
      "tool_calls",
    ) + "data: [DONE]\n\n",
    frame({ content: "unfinished" }, "length") + "data: [DONE]\n\n",
    frame({ content: "x" }, "stop") +
      'data: {"error":{"message":"private"}}\n\n',
  ])
    await assert.rejects(turn(text), /invalid_model_response/);
});
test("no complete turn is emitted on a truncated call and reader is cancelled", async () => {
  let complete = false,
    cancelled = false;
  const source = new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode(frame({ content: "hello" })));
    },
    cancel() {
      cancelled = true;
    },
  });
  for await (const value of parseAgentTurn(source)) {
    complete ||= value.type === "turn.complete";
    break;
  }
  assert.equal(complete, false);
  assert.equal(cancelled, true);
});
