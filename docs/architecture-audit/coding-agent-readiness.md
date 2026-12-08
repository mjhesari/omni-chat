# Coding-agent readiness

## Assessment

OmniDesk provides a reusable chat and gateway-management UI, but it is **not currently an executable coding agent**. It can request/display code as text. It cannot inspect a repository, change files, run commands or process tool calls. The installed development skills/Codex instructions do not become application runtime features.

This document assesses internal reuse from inspected source. It does not assert compatibility or feature parity with any external desktop/coding product. The roadmap below is a proposed direction, not implemented functionality or an approved delivery schedule.

## Reusable foundations

| Existing part | Reuse opportunity | Required adaptation |
| --- | --- | --- |
| [Chat provider](../../features/chat/chat-provider.tsx) and [chat types](../../lib/types/chat.ts) | Conversation UI, drafts, stop/retry and message status patterns | Separate conversational state from durable agent run/step state; support structured events |
| [SSE framing](../../lib/integration/chat-protocol.ts) and [route](../../app/api/chat/route.ts) | Incremental UTF-8 parsing, bounded transport, cancellation and safe errors | Current text-only translator rejects tools and loses nontext events; retain framing while replacing/extending semantic contracts |
| [Gateway transport](../../lib/server/omniroute.ts) | Server-side credentials, fixed destination/path construction and model validation | Add explicit tool-capable request schemas and verified upstream contracts; list membership alone does not certify capability |
| [Model picker](../../features/chat/model-picker.tsx), [catalog](../../features/management/live-catalog-page.tsx) | Model/combo selection, favorites, status/details and comparison | Add verified capability policy and distinguish execution target from display metadata |
| [Management review UI](../../features/management/management-editor.tsx) | Human review, exact delete confirmation, busy/ambiguous-failure patterns | Build actual tool approval capabilities; current confirmation strings do not authorize arbitrary execution |
| [Markdown renderer](../../features/chat/message-content.tsx) | Code/text presentation and copying | Add diff/file/result components; avoid treating rendered model text as executable instructions |
| [Preferences/i18n](../../features/settings/preferences-provider.tsx), [i18n](../../lib/i18n/index.tsx) | Locale, accessibility, defaults and responsive shell | Complete translation gaps; introduce workspace/run-specific preferences |
| [Contract checks](../../scripts), [browser tests](../../tests) | Synthetic gateways, error/cancellation checks, accessibility testing | Add adversarial execution, permission, restart and structured tool-cycle tests |

Local storage schemas can inform an import path, but are not a durable run database. Live gateway analytics/trace readers can remain useful diagnostics; OmniRoute routing decisions are not an agent's tool-execution audit trail.

## Architectural blockers

1. **No execution boundary.** The current Node server has private-settings filesystem access but no workspace-root capability model, filesystem service, terminal/PTY or isolated process runner. Adding `child_process` to the existing BFF would not supply an execution security architecture.
2. **Text-only protocol and domain types.** Messages permit user/assistant text only, and tool-call deltas explicitly fail. There is no tool-call ID, argument assembly/validation, result message, approval event or loop termination model.
3. **No durable run state.** Generation lives in one browser ref and stops on unmount/disconnect. There are no run/step records, transactional persistence, execution queue or restart recovery semantics.
4. **No project context.** Model context is selected chat history plus a system prompt. There is no repository read/index/search, token budget, project instructions pipeline, binary/secret exclusion policy or provenance model.
5. **Local trust assumptions.** Host/Origin protection is not user authentication or a tool permission system. A global plaintext connection and destination-independent histories are insufficient for separate workspaces/accounts.
6. **No review/apply/revert workflow.** There is no patch schema, filesystem transaction/checkpoint, Git/worktree binding, diff approval or recovery after partial writes.

Sources: [desktop assessment](desktop-runtime.md), [chat protocol](../../lib/integration/chat-protocol.ts), [chat types](../../lib/types/chat.ts), [storage hook](../../features/chat/use-workspace-storage.ts), [security](security.md).

## Recommended incremental roadmap — proposed only

| Stage | Scope to implement | Evidence required before expanding |
| --- | --- | --- |
| 1. Workspace identity and trust design | Define workspace/destination identity, authenticated local-client pairing if needed, root allowlists and separate secret/history ownership; choose desktop host versus local execution service | Gateway switch cannot silently reuse another workspace's context; unpaired clients cannot invoke privileged capabilities |
| 2. Durable conversation/run records | Add a versioned persistence layer and import policy; model run, step, event, approval and cancellation states; define restart/idempotency behavior | Interrupted runs recover without replaying side effects; explicit migration and backup/restore tests |
| 3. Read-only repository context | Implement root-scoped list/read/search with path canonicalization, symlink policy, byte bounds, binary/secret exclusions and source attribution | Traversal/symlink escape and oversized-file tests; no file content is sent without the selected workspace/context policy |
| 4. Structured tool protocol | Verify upstream tool contract; add argument streaming/validation, tool-call/result IDs, explicit events and a bounded tool loop | Fragmented arguments, malformed calls, unknown tools and exhausted budgets fail safely; text-only chat remains covered |
| 5. Reviewed file changes | Generate patches, show diffs, require approvals, check preimage/version and apply with checkpoints | Rejected/stale patches do not alter disk; partial application is recoverable and logged |
| 6. Isolated command execution | Add an executor with explicit cwd/env/network/filesystem policy, resource/time limits, process-tree cancellation and output streaming; add PTY only when required | No execution before authorization; cancellation terminates owned process trees; output is bounded; unrelated processes/files are unaffected |
| 7. Bounded coding loop | Combine context, tool results, approvals, retry budgets and verification into a run controller | Step/token/time budgets, permission denial, disconnect/restart and duplicate-action tests; full event history for user review |
| 8. Optional connectors/desktop packaging | Add native bridge or external tools/MCP only after capability/authentication boundaries are established | Each connector has schema, scope, approval and revocation tests; packaging includes a defined update/credential strategy |

Stages build on one another but should remain independently reviewable. Database choice, native framework and execution sandbox are unresolved design decisions, not existing selections in this repository. A desktop wrapper alone would not resolve run durability or permissions. Prioritize read-only context before granting writes or shell execution.

## Near-term debt before agent work

- Partition live histories/favorites by a stable workspace/destination identity and define how old local snapshots migrate.
- Add invalid-configuration recovery and explicit configuration-change invalidation for other clients.
- Reconcile persistence versus send limits; introduce a declared context budget rather than silently dropping history.
- Consolidate legacy/live adapter composition and remove obsolete product copy/comments after separate review.
- Complete runtime schema validation and English editor strings; preserve user/model identifiers as data.

These recommendations follow the verified gaps in [implementation status](implementation-status.md). None were implemented during the documentation extraction.
