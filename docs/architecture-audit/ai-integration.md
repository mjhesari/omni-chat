# AI integration

## Implemented OmniRoute boundary

OmniDesk uses native `fetch`, not a provider SDK. Browser clients call only same-origin BFF routes. The server reads one configured OmniRoute base origin and attaches a Bearer key. Management may use a separate key; otherwise it uses the chat key. Provider-specific authentication and actual model routing are delegated to OmniRoute.

Configuration is read on demand from the saved private connection file, with environment bootstrap when no saved file exists. `gatewayConfiguration()` validates URL shape, credential presence and feature mode before transport. Upstream redirects are refused. This audit verifies the client contract in this repository, not the currently deployed OmniRoute version or its internal behavior.

Sources: [browser chat adapter](../../lib/adapters/gateway-chat.ts), [server transport](../../lib/server/omniroute.ts), [connection store](../../lib/server/connection-settings.ts).

## Provider, model and combo selection

1. `GET /api/chat/models` proxies `/v1/models` and returns normalized `ChatTarget[]`.
2. IDs are preserved exactly; duplicates are removed. Explicit non-text modalities and `chat:false`/`text:false` records are excluded. Entries without contrary metadata are presented as available; this is list membership, not a successful-generation or health test.
3. `owned_by === "combo"` identifies a combo; other records become models. `owned_by` supplies a display provider label, not a user-selectable provider credential.
4. The picker searches/groups targets and supports model favorites. The saved default target is used if available; otherwise new live conversations use the first listed target. A missing target in an existing conversation requires explicit reselection.
5. Management inventory independently reads providers, models and combos, then joins against public targets by exact ID. Combo database IDs are distinct from invocation names. Starting chat from a management card requires the exact matched invocation ID.

OmniDesk does not itself execute fallback, round-robin scheduling, provider load balancing or nested combo routing. Its combo editor configures a subset of upstream combo settings. Local Mock route previews are authored examples, not recorded execution.

Sources: [normalizeTargets](../../lib/integration/chat-protocol.ts), [picker](../../features/chat/model-picker.tsx), [chat defaults/actions](../../features/chat/chat-provider.tsx), [catalog mapping](../../lib/integration/management-mapping.ts), [Mock preview](../../lib/adapters/mock/combo-preview.ts).

## Request/response flow

The browser sends `{model, messages, parameters}` to `POST /api/chat`. It includes nonempty user messages and only complete assistant messages, omitting attachment metadata, local IDs, timestamps, target metadata and failed/stopped assistant output. The server reconstructs a new upstream body:

```ts
{
  model: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  temperature: number,
  max_tokens: number,
  stream: true
}
```

The optional per-conversation system prompt is prepended. The last retained message must be user text. Before generation, the server fetches `/v1/models` again and requires an exact ID match. It then posts to `/v1/chat/completions`.

There is no model-side context compaction, retrieval, repository indexing, token budgeting against a model's advertised context window, automatic retry, provider-specific parameters or assistant reasoning display.

Sources: [gateway adapter](../../lib/adapters/gateway-chat.ts), `chatBody()`/`startChat()` in [omniroute.ts](../../lib/server/omniroute.ts), [generation parameters](../../lib/generation.ts).

## Streaming

The upstream parser incrementally decodes UTF-8 and handles LF, CRLF and CR across chunk boundaries; SSE `data:` lines are combined, while comments/other fields are ignored. `[DONE]` is required for successful upstream completion. Only choice index 0 text deltas are supported. Role/usage-only content produces no visible text; malformed events, structured errors, unsupported choices and truncated streams fail visibly.

The BFF emits its own SSE contract, rather than passing raw provider frames:

```text
data: {"type":"text","text":"..."}
data: {"type":"done"}
data: {"type":"error","code":"invalid_response"}
```

Each actual frame is `data: <JSON>` followed by a blank line. The browser uses POST `fetch` and a reader, not `EventSource` or WebSocket. Pre-stream failures are JSON HTTP errors; mid-stream failures are `error` frames, potentially after partial text. Cancellation propagates through the browser signal, route controller and upstream reader. It cannot guarantee provider-side work or billing stops.

Limits: 512 KiB inbound chat JSON; up to 200 input messages, 64,000 characters per message, 250,000 history characters; 4,000-character system prompt; 64,000 output characters; 131,072-character SSE line/event-data bound; 120-second chat deadline. The route also exports `maxDuration = 130`. Model-list reads have a 10-second deadline and 2 MiB JSON bound.

Sources: [SSE parser](../../lib/integration/chat-protocol.ts), [chat route](../../app/api/chat/route.ts), [server validation](../../lib/server/omniroute.ts).

## Tool calling and agent execution

**Tool calling is missing and explicitly rejected.** No tool definitions, tool choice, tool message role or tool result cycle is sent. `delta.tool_calls`, `delta.function_call` and matching finish reasons throw `unsupported`; they never execute code. The message schema contains only user and assistant records.

**Agent execution is missing.** No planning loop, task/run entity, permission engine, executor, MCP client, worker delegation, terminal, filesystem tooling or durable run recovery exists in the application. Prompt templates in the coding category and rendered code blocks do not add those capabilities. Development-time Codex instructions/skills are separate from product runtime.

Sources: [openAIText](../../lib/integration/chat-protocol.ts), [chat types](../../lib/types/chat.ts), [API routes](../../app/api), [package dependencies](../../package.json), [readiness roadmap](coding-agent-readiness.md).
