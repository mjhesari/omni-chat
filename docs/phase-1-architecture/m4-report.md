# M4 — reviewed single-file changes

**Date:** 2026-12-09. **Status:** implemented bounded slice; end-of-phase execution evidence recorded below. Editor host/browser compatibility remains unverified. This is not completion of Phase 1.

## Implementation

- `packages/agent-engine/{loop,ports}.ts`: an explicitly opted-in read task adds `workspace_propose` for full-image create/modify/delete suggestions. Without `allowChangeProposals: true`, the tool is absent and its invocation is rejected. The model has no apply tool, shell, terminal or privileged UI action.
- `packages/local-agent/changes/service.ts`: exact UTF-8 images, SHA-256, immutable policy/profile/task/workspace subject digest, ten-minute expiry, eight proposals/task. The same rejected subject cannot be silently reissued in that task. Only the current controller can decide using its current control revision and exact digest. A transfer invalidates an in-flight old-controller decision; the new controller can explicitly review the same immutable proposal.
- `packages/local-agent/native/writer.c`, `changes/writer.ts`: fixed executable, no shell/config/environment, held directory descriptors with no-follow traversal, registered root and final parent identity checks, exact preimage and target identity/hardlink checks. Same-directory staging with file fsync, no-replace link create, atomic rename replacement, unlink delete, directory fsync and explicit one-byte commit handshake after Runtime revalidation.
- `packages/local-agent/storage/sqlite.ts`: schema v4 adds `proposals(id,task,digest,data,status)`, `change_journal(proposal,state,receipt)` and `editor_guards(actor,seen,dirty)`. The existing singleton lock governs migration. Task effects are journaled before commit; an unknown `applying` outcome becomes `interrupted` on startup, without replay. Applied receipt records postimage hash/time. Old binaries reject newer schema; chat storage is unchanged.
- `changes/editors.ts`: native IDE reports dirty paths on document changes and every ten seconds. Dirty target or guard older than 30 seconds blocks Web/IDE apply. Guards persist across Runtime restart. `CLEAR_EDITORS` in the terminal is an explicit operator override after saving/closing all affected editors. Arbitrary unconnected editors cannot be observed.
- Web: `features/agent/change-review.tsx`, model/task panels, safe typed adapter and allowlisted BFF routes. Persian/English exact images, bounded line diff, status, digest, explicit reject/approve and distinct delete confirmation. Text is escaped and never executed. Diff removes/adds changed middle blocks with common edge context; it is not a minimal edit-distance algorithm.
- IDE: immutable `omnidesk-change:` virtual documents in `diff-provider.ts`, built-in `vscode.diff`, native proposal picker/decision/confirmation, dirty-buffer reporting, same Runtime API. Webview bridge still accepts action names only. The extension does not write project files.

## Apply authority and limits

Agent CLI defaults to **proposal-only**. Enable effects with `--file-changes reviewed`; each approve still requires `APPROVE` in the Agent terminal. Terminal receives escaped path/operation/subject/hash details. Denial produces no mutation. Neither model output nor a UI checkbox is approval.

Approve requires a completed proposal task, current grant/controller/profile/policy/digest, unexpired subject, clean/fresh registered editor guards and unchanged exact preimage. Runtime rechecks after terminal confirmation and before durable commit. Concurrent applying operations and new model starts during a journaled commit are blocked. Starting another model task before commit prevents the effect.

Each proposal covers **one existing-parent file**, with at most **32 KiB per pre/postimage**. No implicit mkdir, binary/NUL/BOM/non-roundtrip UTF-8, symlink/hardlink, ignored/sensitive path, hidden path, bidi-control path or AGENTS/CLAUDE/GEMINI instruction-file mutation. Images requiring known-secret redaction are refused rather than silently changed. Preserve ordinary mode bits on replacement; create uses 0644. Ownership, ACLs, extended attributes and inode identity are not preserved by replacement. Review generated content before any later execution.

The model finishes before human apply. A decision does not automatically resume the model, send new source context or start inference. Rejection is persisted/displayed, not fed back into an already completed model loop. Multiple proposals require separate decisions; there is **no atomic multi-file batch or automatic rollback**. Unknown results require disk inspection and a fresh reviewed proposal.

## Security boundary and residual limits

This is a trusted-local-user workflow, not filesystem/process isolation against a malicious same-user actor, compromised editor, administrator or kernel. Descriptor checks reject the tested swaps before commit, but POSIX does not provide a combined exact-preimage compare-and-rename/unlink. A final external edit/parent move can race the last check and mutation. Connected editor reporting is cooperative and has transport latency; native terminal approval additionally requires the operator to save/close affected files in every editor. Do not label this safe for concurrent hostile writers or unattended use. A killed helper may leave a hidden `.omnidesk-change-*` staging file in the target directory; inspect it manually while Runtime is stopped. Do not rerun an unknown effect automatically.

Permissions stay disabled unless explicitly selected locally. No user workspace was registered, no real source was modified by the Agent during development, no new live inference was used and no unrestricted command execution exists.

## Verification scope

The user explicitly allowed one end-of-phase exception to AGENTS.md: full Agent build and focused synthetic file-change tests on temporary fixture directories. Existing static lint/typecheck remains required; no mid-phase tests/builds were run. New source tests include `change-{writer,engine,runtime}.test.mjs` and `changes.test.mjs`; directly changed runtime/engine/protocol/client regressions are included at the final gate. No gateway/management application suite is relevant to this change.

VS Code/Cursor host behavior, dirty-buffer event timing, Web end-to-end visuals/interaction, extension bundling/VSIX install, Linux operation and actual model proposal capability remain unverified by those Node fixtures. M3 editor acceptance remains pending. M5 executor and M6 timed leases/checkpoint resume are future work.

Final command outcomes are appended after execution. Setup: [Local Agent](../local-agent.md); IDE review: [extension README](../../packages/ide-extension/README.md); [M4 plan](../superpowers/plans/2026-12-09-m4-reviewed-file-changes.md).

## Final verification record

- `npm run lint && npm run typecheck`: exit 0, including Web and package source types. `npm run build:agent`: exit 0, compiling both fixed native helpers and Runtime packages.
- Focused Node command covered ten relevant Agent test files: **27 unique tests**. Initial sandbox run passed 24 and failed 3 solely with loopback `listen EPERM`. Only the three affected files were retried once with the permitted local-listener access; that run passed all four cases (one migration case had already passed). No unresolved test failure remains.
- The synthetic end-to-end case paired two native clients, configured a fake gateway, generated a proposal via the model tool, verified disk remained unchanged, transferred control, approved/applied once and checked no extra inference/replay. All filesystem changes were inside temporary fixture directories that were removed afterward. No real gateway/model/workspace was used.
- Native fixtures covered create/modify/delete, exact UTF-8, expiry/digest/current controller, terminal denial/revocation/takeover, no-replace create, parent/root swaps, symlink/hardlink/traversal, unsupported images, dirty/stale IDE guards and unknown startup journal state. They do not eliminate the explicitly documented final external-writer race or validate actual IDE events/visuals.
- No application build, extension bundle/VSIX build, browser or editor host test was run. No gateway/management application workflow changed, so those suites were not run.
