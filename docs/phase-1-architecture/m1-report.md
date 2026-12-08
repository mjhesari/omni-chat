# M1 — paired local runtime and read-only web workspace

**Scope:** implemented after the user's “next stage” instruction following narrowed M0. Web App and Agent run on the same user computer. This completes the bounded M1 slice, not the model-driven MVP or all of Phase 1. No real user workspace was registered during development; tests used owned temporary fixtures.

## Delivered implementation

| Area | Verified source and behavior |
| --- | --- |
| Shared wire boundary | `packages/agent-protocol/index.ts`: strict v1 inspection start/cancel envelopes, UUIDs, snapshots, typed events and channel-signing inputs; unknown fields/methods/versions rejected |
| Independent process | `packages/local-agent/cli.ts`, `server.ts`: interactive existing-root `REGISTER`, exact local origin, terminal `APPROVE`/`DENY`, `PAIR`, `REVOKE`, graceful Ctrl+C/SIGTERM/terminal-close handling |
| Private local transport | Runtime binds `127.0.0.1` on an ephemeral port; private owner-only discovery/channel key; native request HMAC with timestamp/nonce replay guard; BFF checks runtime identity/response proof; Host and browser Origin rejected at native API |
| Grants | `auth/grants.ts`: five-minute one-use challenge, attempt limits, local confirmation, hash-only persisted credentials, expiring access, rotating refresh and family revocation on refresh reuse |
| Filesystem | `workspace/files.ts`, `native/reader.c`: descriptor-relative/no-follow project reads, registered root device/inode checks, parent/symlink/hardlink/special-file rejection, bounded UTF-8 preview/search and conservative exclusions |
| Durable inspection | `runtime.ts`, `storage/sqlite.ts`: one active deterministic inspection, start/cancel receipts bound to actor+digest, ordered persisted events, restart → interrupted, no automatic execution replay |
| Singleton/recovery | `storage/lock.ts`, fixed helper lock mode: OS kernel lock, crash release, private diagnostic lock record and atomic discovery publication |
| Web BFF | `lib/server/agent/`: memory-only grant custody, HttpOnly/SameSite cookie, exact Origin + CSRF for POST, cookie/CSRF rotation after pairing, fixed route proxy and safe errors |
| UI | `/projects`, `/agent/[taskId]`, `features/agent/`, `lib/adapters/agent.ts`: Persian/English, connection setup, root tree, text/search, progress/cancel/refresh/replay and responsive layouts |
| Build isolation | Two local npm workspaces; normal Next prebuild/predev/pretypecheck compile protocol only; `build:agent` explicitly builds runtime and fixed C helper; no external dependency added |

Runtime SQLite is separate from browser chat persistence. Schema v1 contains `meta`, `grants`, `spent`, `tasks`, `events`, `commands`; transactions bind command receipts and task events. Newer schema versions fail closed. The Web App has no SQL or native-reader imports in its runtime routes.

## Validation

Observed environment: existing macOS/arm64 host, Node 26.5.1, existing C compiler and project Playwright Chromium. Listener/browser checks needed the tool harness's local process permissions. An initial sandbox-only run failed with `listen EPERM`; those failures were rerun with listener permission rather than skipped. No live OmniRoute inference, IDE, Linux/Windows or command sandbox was tested.

| Command / check | Result |
| --- | --- |
| `npm run build:agent` | Protocol/runtime TypeScript and fixed C helper compile successfully with warnings treated as errors for C |
| `npm run test:agent` | 9 passed: fake peer, private discovery, cookie/CSRF/reset, anchored root/parent replacement, hardlinks, binary/size/exclusion/ignore bounds, challenge/refresh, cancellation/dedup, crash/restart and native protocol/auth/replay |
| `npm run test:agent:ui` | 6 passed across desktop/mobile: local-confirmed pairing, auth/CSRF, safe projection, preview/search, task reload/replay, disconnect, English setup, axe and overflow checks |
| `npm run test:ui` | 59 passed, 1 pre-existing conditional skip: mobile duplicate of the cross-viewport responsive sweep; desktop sweep exercises 320–1440 px |
| `npm run test:gateway` | 18 passed against synthetic gateway |
| `npm run test:management` | 16 passed against synthetic management service |
| `npm run test:settings` | 6 passed, including English and saved connection settings |
| `npm run lint`, `npm run typecheck`, `npm run build` | Passed |
| `check:adapters`, `check:gateway`, `check:management`, `check:settings` | Passed |
| Real CLI in an empty temporary PTY workspace | `REGISTER`, code rotation, `REVOKE`, corrected Ctrl+C exit and temporary-state cleanup verified; no real project registered |
| Visual review | Inspected desktop paired and mobile English setup screenshots; corrected clipped grid content and added keyboard focus to horizontally scrollable setup commands |
| Repository/build hygiene | No literal API-key pattern found in changed/new source/docs; no private state/key/env or Local Agent executable in Next output traces; compiled package output ignored; lockfile adds local workspace links only |

Tests use fixed synthetic code/approval controls in `tests/fixtures/agent.mjs`, isolated temporary roots/state and test ports. These controls are not production runtime endpoints. Runtime integration uses private fixture credentials without printing them. `tests/agent/recovery.test.mjs` kills only its owned fixture child to prove lock release and one interrupted recovery event.

The original preimplementation suite was exercised before the modules existed. Later negative tests caught mismatched authentication-status expectations, an asynchronous fixture-approval race and a non-keyboard-accessible scroll region; these were corrected and rerun. The terminal smoke check caught readline consuming Ctrl+C; terminal events now invoke the same shutdown path as process signals.

## Differences from the full design

- **Existing roots only.** CLI registration is explicit; root creation, switching, multiple roots, browser file-picker authority and local parent confirmation for new roots are not implemented.
- **Deterministic inspection only.** No model port, provider adoption, gateway request, AI context, tool-call parser or model execution exists in the Agent. Existing general chat keeps its own gateway integration. The framework-independent model engine is M2 work.
- **Read-only authority only.** No changes/proposals/diffs, approval grants for effects, Git automation, terminal/PTY service, arbitrary executable, container executor or IDE client exists.
- **Small protocol subset.** Inspection events/snapshots and command deduplication are real; controller leases, effect artifacts, resumable checkpoints, cursor compaction and automatic reconnect/backoff remain proposed. Any paired client for this registered root can observe saved tasks; cancel is owner-only.
- **Local OS-user trust.** Private-file channel HMAC/peer proof is implemented; OS keychain, TLS/encrypted storage and protection from malicious processes under the same OS user are not. The proof is not a separately signed SSE/body integrity layer.
- **Runtime support gate.** macOS was tested. Linux is code-gated as eligible but untested; Windows is rejected. No installer, auto-start service, VSIX or container/image provisioning was added.
- **Operational bounds.** No automatic data pruning, full Git ignore engine, comprehensive secret scanner, live discovery health probe, task-history list or BFF multi-process session store exists. Pairing confirmation can outlast the browser timeout; see the runbook's recovery steps.

These are explicit M1 limits; they must not be presented as completed Phase 1 capabilities. The historical M0/audit documents retain their original evidence, while this report and the [runbook](../local-agent.md) describe the subsequent implementation.

## Next scope

M2 would add the first model-driven read-only task through OmniRoute: a separately verified tool-compatible target, strict fragmented tool-call decoding, a portable serial engine, bounded/provenance-aware context, cancellation and visible tool activity. Model capabilities and shared credential/profile adoption must be resolved before enabling such tasks. File changes, IDE implementation and commands stay in their later milestones. No M2 behavior is enabled by M1.
