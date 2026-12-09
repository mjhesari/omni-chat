# M3 — shared IDE adapter (source implementation)

**Date:** 2026-12-09. **Status:** source delivered; executable IDE/VSIX/Cursor acceptance gates remain pending. This is not a Phase 1 release or a claim of tested editor compatibility.

## Implemented

- `packages/agent-client/{discovery,transport}.ts`: owner-only discovery, loopback HMAC request/peer proof and bounded JSON, shared by the Next BFF and IDE. BFF retains its separate cookie/CSRF/session refresh boundary in `lib/server/agent/`.
- `packages/ide-extension/`: stable VS Code API manifest (`^1.95.0`, local UI extension host), action-only decoded bridge, default-deny CSP panel, native consent/model/task pickers, SecretStorage grant rotation, trusted single local root, saved selection references, task SSE attach/replay, explicit control/cancel/disconnect. There is no engine, provider catalog or credential form in the extension.
- `packages/local-agent/server.ts`: private discovery adds configured local origin; authenticated native-only `POST /v1/workspace/bind` matches canonical path/device/inode; `GET /v1/tasks?workspaceId=<uuid>` lists up to 50 safe summaries. The absolute-root binding endpoint is not exposed by the Web BFF.
- `packages/agent-protocol/index.ts`, `runtime.ts`, `storage/sqlite.ts`: task control revision and explicit `task.acquire-control` CAS; snapshots project viewer-relative `canControl`; previous owners cannot cancel after takeover. A `task.control` event records the revision without exposing actor identity. Existing command deduplication and task deadlines still apply.
- SQLite schema v3 adds `tasks.control_revision INTEGER NOT NULL DEFAULT 0`. Migration under the existing singleton lock supports v1/v2 state; older binaries reject v3. No chat database change.
- `contextRefs` on read starts: at most five relative-path/SHA-256/line references, 200 lines per reference. The IDE currently attaches one. Runtime re-reads permitted bytes once, checks the hash, redacts and caps excerpts at 8,000 characters before the engine receives labeled untrusted context. The existing total serialized context budget includes these excerpts. Dirty editor content is never accepted as a runtime file authority.
- Web task takeover and recent shared task links in `features/agent/{task-page,projects-page}.tsx`; Persian/English web labels. The first extension preview uses English and IDE theme tokens.
- `scripts/{build-ide,package-ide}.mjs`: standalone CommonJS bundle targeting Node 20 and explicit allowlist VSIX packaging; `@types/vscode` 1.95.0 and esbuild 0.27.0 are development dependencies. No IDE is installed/updated and no extension is automatically installed/published.

## Validation scope

User-added `AGENTS.md` requires one final lint/typecheck pass and restricts test suites to changed gateway/management areas. No gateway/management workflow changed here. Agent/IDE/browser tests, application/Agent/extension builds, VSIX generation/install and live inference were **not executed** during M3. Existing M1/M2 evidence is historical and does not validate these changes.

Authored, unexecuted cases: `tests/ide/bridge.test.mjs` (action boundary, trust/location, bounded references), `tests/agent/ide-transport.test.mjs` (private native discovery, exact workspace bind and shared safe task listing without Next), `tests/agent/cross-client.test.mjs` (CAS, dedup, old-owner denial), `tests/agent/selection-context.test.mjs` (stale hash before inference, untrusted context/budget). The existing migration assertion now expects schema v3.

Final static-check result is recorded below. Static analysis cannot establish transport/editor/runtime behavior.

## Limits and deferred work

- VS Code and Cursor host smoke tests, package installability and cross-client live flows are pending. Cursor app metadata was read (3.33.23), not launched or validated. Baseline stable API declarations were read from the installed official `@types/vscode` package; online documentation tooling failed technically.
- Multi-root selection is deliberately rejected rather than guessing; custom state location must be inherited by the IDE process. The extension requires a preconfigured/verified shared profile for inference.
- Persisted control ownership + independent CAS revision is implemented. Timed renewable leases, checkpoints and safe resume remain M6; the existing bounded task deadline governs a detached controller. Closing a panel does not stop its task. Refresh failures require explicit reconnect/re-pair.
- No source write/apply, proposal, native diff provider or terminal/executor. Diffs belong to M4 once immutable proposals exist. Remote IDE, hosted web relay, Windows runtime, JetBrains and auto-install remain outside this slice.
- Activity presentation is capped at 100 rows in IDE; task list is the last 50, without pagination. Event storage retention remains unchanged. Agent prose is escaped plain text rather than rendered Markdown.

Operator workflow and manual acceptance checks: [extension README](../../packages/ide-extension/README.md), [Local Agent runbook](../local-agent.md). Detailed scope: [M3 implementation plan](../superpowers/plans/2026-12-09-m3-ide-adapter.md).

## Final static-check record

- The single planned `npm run lint && npm run typecheck` invocation reached a successful lint result, then failed in the existing `pretypecheck` hook with TS6059: the new native client inherited another package’s `rootDir`/`outDir`. Its own paths were corrected and only generated stray artifacts from that failed compile were removed.
- The permitted single retry, `npm run typecheck`, exited 0. It covered the Web App plus the changed package sources through `tsconfig.agent-check.json`. No unresolved static-check failure remains. Lint was not repeated after the JSON-only compile-path correction.
- The pre-existing hook compiled the protocol, OmniRoute client and shared native SDK. No Next application build, full Agent/native-helper build, extension bundle, VSIX generation or behavioral test ran. No real inference request was issued.
