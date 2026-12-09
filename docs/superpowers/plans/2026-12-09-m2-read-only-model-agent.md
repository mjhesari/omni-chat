# M2 Read-only Model Agent Implementation Plan

> Execution follows current session instructions: native implementation in this session, no delegation. Checkboxes record verified work; this plan does not authorize later milestones.

**Goal:** A paired web user selects a verified OmniRoute model, submits a read-only workspace question, sees bounded tool activity and a streamed answer, and can cancel/reload without replaying execution.

**Architecture:** Two portable packages (`omniroute-client`, `agent-engine`) provide strict complete-turn tool parsing and a serial injected-port engine. Local Agent owns workspace tools, model/profile authority, budgets and durable projections. Next remains a fixed same-origin BFF and general chat retains its text-only parser.

**Tech Stack:** Existing TypeScript/Node 26/Next 16.5.1, native fetch/SSE, existing SQLite and native reader. Local npm workspace links only; no external dependency or runtime upgrade.

**Spec:** `docs/phase-1-architecture/model-integration.md`, `repository-design.md`, M2 in `2026-12-08-omnidesk-phase-1.md`; M1 boundaries in `docs/local-agent.md`.

## Global constraints

- Web App and Local Agent on the same user's computer. No `src/`, new backend framework, IDE implementation, writes to project files or project commands.
- OmniRoute remains the only model gateway. Exact public invocation IDs; unknown tool capability and unproven combos cannot execute. No inferred fallback capability.
- Existing grants, native channel proof, selected-root anchored reader and same-origin/CSRF boundary remain authoritative.
- Credentials/management keys never enter engine, browser state, model context or raw error output. Provider payloads are not returned to the UI.
- Model capability probes are explicit and synthetic. The user has approved one small real probe with an independently selected model; no project files are sent by that probe.
- Repository text/tool output is untrusted data. Only fixed read/list/search tool schemas exist; complete validated rounds precede any invocation.
- Default conservative operator budget: 24,000 serialized input characters, output cap 1,024 tokens/turn, 6 turns, 12 tool calls, 4 calls/turn, 120-second task timeout. These are limits, not claimed model context sizes.
- Preserve unused legacy connection behavior. Shared-profile adoption is explicit/local-confirmed; after adoption Runtime is the sole canonical profile writer and Next reads/delegates. No silent stale credential copy.

## Review focus

1. Fragmented/multibyte/repeated/incomplete tool frames: no tool runs before valid finish + DONE; duplicate call IDs/unknown tools/malformed arguments fail closed (Task 1/2).
2. Secret-bearing or malicious repository text: anchored policy, redaction, explicit source/range/hash/truncation and read-only tool allowlist before model egress (Task 2/3).
3. Model/profile changes during a task: pin revision and invalidate capability evidence; stop before another inference/tool round (Task 3).
4. Cancellation, browser disconnect and runtime crash: abort owned model request; persist interrupted/cancelled state; reattach only observes (Task 3/4).
5. Shared profile adoption interrupted or competing saves: compare revisions, pending adoption recovery, one canonical writer, unpaired/non-operator writes rejected (Task 3).

## Task 1 — portable transport and strict tool stream

**Files:** create `packages/omniroute-client/{package.json,tsconfig.json,index.ts,framing.ts,tools.ts,targets.ts,node/profile.ts}`; modify `scripts/build-agent.mjs`, package/lockfile and `lib/integration/chat-protocol.ts`; tests `tests/agent/model-stream.test.mjs`.

**Interfaces:** `sseData(body)`, `normalizeModels(unknown)`, `streamAgentTurn(profile, request, signal): AsyncIterable<ModelDelta>`, `ModelMessage`, `ModelToolCall`, `ToolDefinition`, `ModelTurnRequest`; Node-only private profile entry exports separately.

- [x] Add/run failing fragmented UTF-8/CRLF, multiple calls, duplicate IDs, unknown/legacy formats, excessive arguments, invalid JSON, error-after-text, missing finish/DONE and reader cancellation tests.
- [x] Extract framing/target primitives with legacy AdapterError translation; preserve general-chat rejection of tools. Implement fixed `/v1/models` and `/v1/chat/completions` transport, bounded JSON/SSE and safe status errors.
- [x] Require index 0, contiguous call indexes, canonical assistant calls, stop/tool_calls finish and DONE before `turn.complete`; no provider extension guessing or partial execution.
- [x] Compile package and run stream plus existing gateway checks to zero failures.

## Task 2 — portable bounded serial engine

**Files:** create `packages/agent-engine/{package.json,tsconfig.json,index.ts,ports.ts,loop.ts,context.ts}`; runtime `packages/local-agent/model/tools.ts`; tests `tests/agent/engine.test.mjs`.

**Interfaces:** `runTask(input, ports, signal): Promise<void>` with `ModelPort`, `ToolPort`, `beforeRound`, `emit` and redaction ports. Registered `workspace_list`, `workspace_read`, `workspace_search` definitions/argument decoders are engine-owned; policy/OS implementation remains runtime-owned.

- [x] Add/run failing serial transcript/order, no unknown or partial tools, call/round/context budget, cancellation and malicious-data tests.
- [x] Implement bounded prompt/context assembly with provenance-aware JSON results, exact call IDs and one result per call; validate all calls before invoking any.
- [x] Implement fixed runtime tools over existing `WorkspaceFiles`, text/range/search limits, safe truncation, file digest and credentials/known-token redaction. No raw absolute paths or automatic full-project context.
- [x] Verify fake-model read/search → answer, explicit denial results and cancellation.

## Task 3 — runtime model authority, shared profile and persistence

**Files:** runtime `model/gateway.ts`, protocol `index.ts`, storage `sqlite.ts`, coordinator `runtime.ts`, `server.ts`, `cli.ts`; Node profile module; Next `connection-settings.ts`, `app/api/connection/route.ts`, `lib/server/agent/{handler,profile,runtime-client}.ts`; tests `tests/agent/{gateway-profile,model-runtime}.test.mjs`.

**Interfaces:** native/BFF `gateway` projection, `gateway/adopt`, `gateway/commit`, `gateway/probe`; native operator-only profile update. Browser adoption accepts only current saved revision, never credentials/URL. Canonical profile is private in Agent state; Next stores a private pointer. Pending adoption cannot run tasks until commit; retry completes the same adoption.

- [x] Add/run failing migration v1→v2, public-target membership/combos, unknown capabilities, two-round synthetic probe, profile revision drift, credential projections, operator writes and restart tests.
- [x] Implement private profile validation/atomic writer; local-confirmed adoption; Next pointer migration and canonical read/delegated saves. Preserve all non-adopted legacy checks.
- [x] Add direct `/v1/models` inventory and persisted revision-keyed capability evidence. Probe the selected independent target, normally from public discovery; apply the management-membership/local-confirmation exception in ADR-007 for an explicitly selected hidden direct model. Verify the harmless round trip before enabling it.
- [x] Extend task protocol/start body with read mode, model/revision/prompt and explicit context permission; schema v2 adds mode/details, safe answer/tool/error events; M1 inspection wire behavior remains intact.
- [x] Compose engine into single-task coordinator with 120s bound, cancellation, safe streaming projection, interrupted recovery and no replay on reload. Runtime remains independent of Next.
- [x] Test complete paired native/native fake-gateway path with Next unavailable and paired BFF browser path and profile changes before another model turn.

## Task 4 — web task UI, live evidence and regressions

**Files:** new `features/agent/model-task-panel.tsx`; modify `projects-page.tsx`, `task-page.tsx`, `agent.css`, `use-agent-error.ts`, `lib/adapters/agent.ts`; fixture/browser tests; runbook/M2 report and status indexes.

- [x] Add explicit saved-profile adoption/local confirmation UI, bounded model selection with verified/unknown/combo-blocked states, cost-consent probe and workspace-egress task consent.
- [x] Add task prompt, streamed answer, safe tool activity, failure/cancel/reload state in Persian/English; preserve inspection UI and mobile/accessibility checks.
- [x] Run the authorized real synthetic probe and serial engine against the explicitly selected Groq model. Record the observed public-inventory discrepancy and ADR-007 exception; no gateway permissions or visibility settings are changed.
- [x] Run Agent/unit/security and browser suites, four existing checks, lint/typecheck/build and existing regression browser suites sequentially. Inspect screenshots and confirm no credentials/native executables in browser/build projections.
- [x] Update documents with actual implementation, evidence and remaining external/platform gates; do not mark unverified live acceptance complete.

## Final evidence

See [M2 report](../../phase-1-architecture/m2-report.md): 19 Agent cases, 8 Agent browser cases, 99 legacy browser passes/1 existing conditional skip, pure integration checks, lint/typecheck, runtime build, final sandboxed Webpack production build and two bounded real-model checks using synthetic data. No real workspace/profile was adopted automatically. M3–M7 remain future scope.
