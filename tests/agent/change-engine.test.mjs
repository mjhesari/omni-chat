import test from "node:test";
import assert from "node:assert/strict";
import { runTask, decodeTool } from "../../packages/agent-engine/dist/index.js";
import {
  PROTOCOL,
  decodeCommand,
  decodeEvent,
  changeDiff,
} from "../../packages/agent-protocol/dist/index.js";
import { randomUUID } from "node:crypto";
test("proposal tool is available only after task opt-in and never claims to apply", async () => {
  for (const enabled of [false, true]) {
    let turns = 0,
      calls = 0;
    const ports = {
      model: {
        async *streamTurn(request) {
          turns++;
          assert.equal(
            request.tools.some((t) => t.function.name === "workspace_propose"),
            enabled,
          );
          if (turns === 1)
            yield {
              type: "turn.complete",
              finish: "tool_calls",
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "p",
                    type: "function",
                    function: {
                      name: "workspace_propose",
                      arguments: JSON.stringify({
                        path: "app/file.ts",
                        operation: "create",
                        content: "after",
                      }),
                    },
                  },
                ],
              },
            };
          else {
            assert.match(request.messages.at(-1).content, /pending_review/);
            yield { type: "text.delta", text: "Review the proposal" };
            yield {
              type: "turn.complete",
              finish: "stop",
              message: { role: "assistant", content: "Review the proposal" },
            };
          }
        },
      },
      tools: {
        async invoke(name) {
          calls++;
          assert.equal(name, "workspace_propose");
          return { status: "pending_review", applied: false };
        },
      },
      beforeRound() {},
      emit() {},
      redact: (s) => s,
    };
    const result = runTask(
      {
        model: "fixture/model",
        prompt: "Suggest",
        contextCharacters: 24000,
        maxOutputTokens: 128,
        allowChangeProposals: enabled,
      },
      ports,
      new AbortController().signal,
    );
    if (enabled) await result;
    else await assert.rejects(result, (e) => e.code === "forbidden");
    assert.equal(calls, enabled ? 1 : 0);
  }
  for (const invalid of [
    { path: "a", operation: "exec", content: "x" },
    { path: "a", operation: "delete", content: "" },
    { path: "a", operation: "create" },
  ])
    assert.throws(() => decodeTool("workspace_propose", invalid));
  const command = {
    protocol: PROTOCOL,
    commandId: randomUUID(),
    workspaceId: randomUUID(),
    body: {
      type: "task.start",
      mode: "read",
      modelId: "fixture/model",
      profileRevision: randomUUID(),
      prompt: "Suggest",
      allowWorkspaceContext: true,
      allowChangeProposals: true,
    },
  };
  assert.equal(decodeCommand(command).body.allowChangeProposals, true);
  assert.throws(() =>
    decodeCommand({
      ...command,
      body: { ...command.body, allowChangeProposals: "yes" },
    }),
  );
  assert.equal(
    decodeEvent({
      protocol: PROTOCOL,
      taskId: randomUUID(),
      workspaceId: randomUUID(),
      seq: 1,
      at: new Date().toISOString(),
      body: { type: "change.proposed", proposalId: randomUUID() },
    }).body.type,
    "change.proposed",
  );
});

test("review diff marks exact changed lines and common edge context", () => {
  assert.equal(
    changeDiff("a\nb\nc", "a\nx\nc"),
    "--- before\n+++ after\n a\n-b\n+x\n c",
  );
  assert.equal(changeDiff(null, ""), "--- before\n+++ after\n+");
  assert.equal(changeDiff("", null), "--- before\n+++ after\n-");
});
