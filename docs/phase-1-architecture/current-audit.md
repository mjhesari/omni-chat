# A. Current architecture audit and reuse map

**M6 update:** bounded pure-read continuation, shared attempt budgets, controller leases and native unknown-effect reconciliation now have source implementation. See [M6 report](m6-report.md) for supported/unsupported modes and actual evidence; older absence statements remain historical.

**M5 update:** opted-in command proposals and explicitly confirmed isolated Node/npm profiles now have a bounded implementation; Docker/image provisioning is manual and default-off. See [M5 report](m5-report.md) for actual evidence/limits; older absence statements below are historical.

**M4 update:** opted-in model proposals and reviewed single-file effects now have source implementation. See [M4 report](m4-report.md) for actual scope, explicit default-disabled apply, cooperative editor guards, filesystem limits and final fixture evidence; broader baseline absence statements are historical.

**M3 source update:** shared native transport, IDE adapter, saved context references and CAS task control now exist; editor/VSIX behavior is unverified. The [M3 report](m3-report.md) supersedes earlier absence statements below.

**Historical baseline before M1.** See the [M1 report](m1-report.md) for subsequently implemented runtime, storage, local project UI and pairing. Earlier absence statements describe this original inspection only.

For subsequent portable client/engine, shared profile and model-task evidence, see [M2](m2-report.md).

**Verified current state:** source inspected on 2026-12-08. Package versions are Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3 and Tailwind 4.3.5. Root `app/`, `features/`, `components/`, `lib/`; no `src/`. Source takes precedence over historical documentation/comments.

## Actual boundaries

Server route components choose live/Mock pages. Client contexts own chat/preferences and local persistence. Browser adapters call same-origin BFF routes. Server-only modules authorize local origin/Host, read one private connection configuration, call fixed OmniRoute paths and project JSON/SSE. The root language provider reads a non-secret cookie. There is no runtime worker or durable agent process.

General chat lists public targets, validates exact invocation IDs, posts text history and generation parameters, and streams text/done/error. The parser actively rejects tool/function-call deltas. Local snapshots preserve conversations/prompts by Mock/live mode, not by gateway/project identity. One browser ref tracks generation; no resumable server task exists.

Management has real inventory/reports and narrow reviewed mutations. Its confirmation strings and snapshot checks are useful UI/validation patterns, not an execution approval authority. Logs and recorded combo traces are gateway routing observations, not local execution events.

Sources: [package](../../package.json), [workspace layout](../../app/(workspace)/layout.tsx), [chat state](../../features/chat/chat-provider.tsx), [transport](../../lib/server/omniroute.ts), [protocol](../../lib/integration/chat-protocol.ts), [management actions](../../lib/server/management-actions.ts).

## Reuse / modify / replace

| Existing component | Current responsibility | Reuse / Modify / Replace | Reason |
| --- | --- | --- | --- |
| `features/chat/chat-workspace.tsx`, composer/message list | General chat interaction | Reuse visual patterns; add separate agent view/state | Avoid rewriting working chat or embedding a second loop in UI |
| `features/chat/message-content.tsx`, UI modal/copy controls | Safe Markdown and dialogs | Reuse | Display-only; add structured tool/diff cards beside them |
| `features/chat/chat-provider.tsx` | Browser conversation actions and one streaming ref | Keep general chat; do not promote to engine | Depends on React/browser state; cannot own durable agent runs |
| `app/api/chat/route.ts` | Request-lifetime text SSE BFF | Keep; add dedicated agent routes | Aborts on disconnect; text-only response loses structured events |
| `lib/integration/chat-protocol.ts` | SSE framing, text extraction, target normalization | Extract/reuse framing; retain existing text parser; add tool parser | Current deliberate tool rejection is correct for general chat |
| `lib/server/omniroute.ts` | Credentials, local guard, text validation/upstream fetch | Reuse validation patterns; extract portable gateway primitives | `server-only` and Next-local guard cannot be engine dependencies |
| Model picker + live catalog | Discovery, favorites, comparison, invocation mapping | Reuse; add capability evidence | No second hardcoded extension catalog; availability is not tool compatibility |
| `lib/server/connection-settings.ts`, connection UI | Shared server credential bootstrap/save/test | Preserve legacy mode; explicit shared-profile adoption | Runtime must work with Next stopped; avoid independent credential editors |
| `lib/server/management.ts`, actions and live reports | Existing OmniRoute operations | Reuse unchanged initially | Management keys never become agent-tool credentials |
| `lib/adapters/local-workspace.ts`, storage hook | Browser snapshots | Keep general history; add runtime task store | No project/gateway isolation or durable execution semantics |
| `features/management/management-editor.tsx` | Human review/pending/ambiguous-failure UI | Reuse patterns; replace authority for agent actions | Agent approval must bind exact bytes/command, version and principal |
| Existing Route Handlers | Local BFF | Extend with authenticated `/api/agent/v1/*` | No Express/Nest service or generic filesystem/shell proxy |
| Authentication/account logic | Host/Origin/Fetch Metadata checks only | Add local paired sessions for agent paths | No existing accounts or login; local headers alone are not identity |
| Preferences/i18n/settings | Browser defaults/locale/accessibility | Reuse; add workspace-bound selections | Existing general-chat settings must not silently authorize tools |
| Check scripts, Playwright fixtures | Protocol, local-origin, mutation and UI regression tests | Reuse; extend | Need new path/approval/restart/adversarial coverage, not replacement |
| Legacy GatewayProvider/Mock ports | Original simulation state | Preserve initially; label for later cleanup | Stale composition comments must not drive architecture |

Paths above resolve from repository root. Additional sources: [browser storage](../../features/chat/use-workspace-storage.ts), [model picker](../../features/chat/model-picker.tsx), [connection form](../../features/management/live-connection.tsx), [management editor](../../features/management/management-editor.tsx), [adapter composition](../../lib/adapters/index.ts), [API handlers](../../app/api).

## Missing capabilities and risks

No database/agent tables, task event journal, tool-role messages, worker loop, workspace roots, project search, filesystem mutation tool, terminal/PTY, sandbox, native bridge or IDE extension exists. No accounts, credential vault or application approval capability exists. `.agents/skills` and Codex instructions are developer tooling, not shipped features.

Important integration constraints:

- `authorizeLocal()` is a local-origin defense, not protection against another native process.
- Saved gateway config is plaintext, process-wide file state; writes have no interprocess lock.
- Changing real gateway does not partition old chat context; coding history must be new and identity-bound.
- Snapshot storage permits 2,000 messages while sends permit 200; no token budget/context compaction.
- Invalid private config can throw before settings renders. Some live editor strings remain Persian and capability controls have Mock/live differences.
- Successful client response casts are not complete runtime validation; agent protocol needs real decoding.

Sources: [guard](../../lib/server/omniroute.ts), [store](../../lib/server/connection-settings.ts), [snapshot validator](../../lib/adapters/local-workspace.ts), [chat types](../../lib/types/chat.ts), [existing status report](../architecture-audit/implementation-status.md).

## Audit limits

Repository structure, relevant existing guides, route handlers/types/adapters, state/persistence and test definitions were inspected. Codebase-memory reports this project unindexed; direct source inspection is the evidence. No live gateway compatibility test, user credential read or execution sandbox test was performed. External documentation constraints are separated in [evidence](evidence.md); working-tree facts are not inferred from upstream marketing or old phase reports.
