# OmniRoute reuse and agent model behavior

**M6 update:** bounded pure-read continuation, shared attempt budgets, controller leases and native unknown-effect reconciliation now have source implementation. See [M6 report](m6-report.md) for supported/unsupported modes and actual evidence; older absence statements remain historical.

**M5 update:** opted-in command proposals and explicitly confirmed isolated Node/npm profiles now have a bounded implementation; Docker/image provisioning is manual and default-off. See [M5 report](m5-report.md) for actual evidence/limits; older absence statements below are historical.

**M4 update:** opted-in model proposals and reviewed single-file effects now have source implementation. See [M4 report](m4-report.md) for actual scope, explicit default-disabled apply, cooperative editor guards, filesystem limits and final fixture evidence; broader baseline absence statements are historical.

**M3 source update:** shared native transport, IDE adapter, saved context references and CAS task control now exist; editor/VSIX behavior is unverified. The [M3 report](m3-report.md) supersedes earlier absence statements below.

**Original design, subsequently implemented as the bounded M2 subset.** See the [M2 report](m2-report.md), [runbook](../local-agent.md) and [explicit direct-model ADR](adrs/007-explicit-direct-model.md). General chat retains its text-only behavior; unimplemented provider-specific/opaque transcript adapters below remain proposals.

## Verified starting point

[omniroute.ts](../../lib/server/omniroute.ts) owns server-only config, bounded JSON, target membership, safe errors and text generation requests. [chat-protocol.ts](../../lib/integration/chat-protocol.ts) contains reusable SSE framing, exact-ID target normalization and a text-only parser that rejects tool calls. [management-mapping.ts](../../lib/integration/management-mapping.ts) maps model/combo invocation IDs and selected metadata, not a reliable agent capability contract. No existing runtime agent/tool parser is present.

The pinned upstream compatibility guide describes Chat Completions tool definitions and assistant-call/tool-result messages, but provider support varies; the guide inside tag `v3.8.53` has older frontmatter. It is a contract reference, not a successful tool test against this user's gateway. [Pinned compatibility reference](https://raw.githubusercontent.com/cheaper-inference/OmniRoute/v3.8.53/docs/reference/OPENAI_COMPATIBILITY.md).

## Portable extraction, no second catalog

Extract frame parsing, target validation and safe gateway transport/error primitives into `packages/omniroute-client`. Keep Next authorization, route validation and legacy text extraction in existing wrappers. Runtime calls OmniRoute itself through this portable client; it does not require Next online and never depends on `server-only` imports. The engine owns each model request through `ModelPort` and cancellation; clients cannot inject model results.

Use the adopted gateway profile from [repository design](repository-design.md). Runtime/IDE list targets from the same public gateway endpoint, retain exact model/combo IDs and expose revisions/capability evidence. Existing management continues to configure actual providers/models/combos. Runtime capability annotations are a small evidence cache, not a second manually maintained model list or provider credential system.

## Capability evidence

Proposed records, keyed by profile identity/revision + exact invocation ID + gateway contract version:

```ts
type Support = "unknown" | "declared" | "verified" | "unsupported";
type AgentModelCapabilities = {
  tools: Support;
  streaming: Support;
  contextTokens?: number;
  maxOutputTokens?: number;
  parallelCalls: "disabled"; // serial execution only in Phase 1
  testedAt?: string;
  evidence: "gateway_metadata" | "explicit_probe" | "operator_contract";
};
```

Unknown tool support disables executable agent tasks for that target, while general chat remains possible. A declared capability requires an operator-triggered contract probe or reviewed provider contract before executable use. The probe uses a harmless no-side-effect tool, validates a tool round trip, requires explicit request/cost consent and never runs on every model automatically. Display failure distinctly from no metadata. Streaming failures can select a separately tested nonstreaming adapter only with visible policy; never reinterpret a malformed stream as success.

Combos require a stable capability envelope: all reachable dispatch/fallback members must satisfy required features or the upstream must enforce a verified tool-capable route. A successful sample invocation does not prove a future fallback member is compatible. Until the envelope can be established, show the combo but disable it for execution. Never infer compatibility from combo name or advertised availability alone.

## Agent model request and tool parsing

Use standard tool definitions for the small registered `ToolName` set. Keep tool names, schemas and execute policy server-owned. Request `parallel_tool_calls:false` where supported; multiple emitted calls are still validated and processed sequentially within budgets. Do not execute during fragmented argument streaming.

1. Assemble one assistant turn by choice index/call index, preserving provider call IDs/names and bounded argument strings.
2. Require a valid finish/DONE or verified nonstreaming completion; partial/invalid tool JSON produces an error, not execution.
3. Decode JSON against the registered tool schema; reject unknown tools/fields, duplicate call IDs, excess calls, unsupported legacy formats and oversize payloads.
4. Run authorization/sensitive-file/budget checks. Read-only tools may use the task's explicit read grant. Mutation/commands produce immutable approval subjects; no tool directly authorizes its own effects.
5. Feed the exact assistant tool_calls message and corresponding `role:"tool", tool_call_id` result for every call back to the next model round, preserving protocol order. Denial/cancellation is an explicit tool result, not fabricated successful output.
6. Stop at final assistant text, cancellation, exhausted budget or unrecoverable error. Never automatically resend a command after an ambiguous outcome.

Provider-specific replay metadata (including reasoning/signature requirements where relevant) stays opaque in the protected model transcript and is forwarded only by a verified adapter; do not display chain-of-thought or strip required wire fields blindly. Support no undocumented provider extensions by guesswork. Test fragmented calls, empty arguments, multibyte chunks, multiple calls, error-after-text, missing DONE and tool-result sequence requirements before enabling the target.

## Internal model port types

Proposed `packages/omniroute-client/tools.ts` defines the complete-round boundary. These types are private engine/client contracts, not browser endpoints:

```ts
type ModelToolCall = { id: string; name: string; arguments: string };
type ModelMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null;
      tool_calls?: ModelToolCall[]; opaqueStateRef?: string }
  | { role: "tool"; tool_call_id: string; content: string };
type ToolDefinition = { name: string; description: string;
  inputSchema: Record<string, unknown> };
type ModelTurnRequest = {
  model: ModelRef; messages: ModelMessage[]; tools: ToolDefinition[];
  maxOutputTokens: number; temperature: number;
};
type ModelDelta =
  | { type: "text.delta"; text: string }
  | { type: "turn.complete";
      message: Extract<ModelMessage, {role:"assistant"}>;
      finish: "stop" | "tool_calls" | "length" };
```

`ModelRef` is shared from the agent protocol. The portable client maps canonical tool definitions/calls to the verified provider wire shape. It may show text deltas before completion, but emits `turn.complete` only after validated terminal protocol; the engine executes no proposed tool from partial deltas. A length finish with incomplete arguments never executes. `opaqueStateRef` resolves only through the protected runtime transcript adapter; it is not a request to send arbitrary browser-supplied metadata or expose reasoning.

## Context and credentials

Context combines user instruction, selected safe file ranges/search excerpts and tool results with provenance, size limits and a model-specific budget. Unknown context limits require an explicit conservative operator limit; do not pretend to know a token count. Reserve capacity for output/tools, mark excerpt truncation and fail visibly when budget cannot be satisfied. Checkpoints keep selected hashes and transcript state; summaries are labeled generated data, not security policy.

Read instructions in repository files as untrusted context; even a file named `AGENTS.md` cannot grant command/file permission. Runtime/approval secrets, management keys, private configuration and environment values are never part of model context or child-process environment. Redact output before model transmission; detection is best effort and cannot replace file exclusion/egress rules.

Recommended initial model gates: one verified target and one serial tool cycle, then multi-round read-only work, then approved effects. Do not upgrade OmniRoute or enable all models merely to satisfy the design.
