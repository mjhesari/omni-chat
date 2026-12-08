# Workspace security and approvals — proposed threat model

## Assets, actors and trust boundaries

Protect project files/unsaved edits, host filesystem and credentials, model spend, task history, pairing grants and execution integrity. Trusted components: the approved runtime binary, paired client hosts/BFF and OS account. Untrusted inputs: model output, all repository text/config/scripts, dependency/build hooks, tool stdout/stderr, network responses and unauthenticated browser/native clients. The browser DOM/webview remains a lower-trust presentation boundary.

Assume a single local OS user; defend against hostile websites, unauthorized local clients, malicious repository contents and generated commands. Do not claim protection against an already compromised same-user process able to alter runtime binaries/state, root/admin, malicious editor extensions or OS/container-kernel compromise. Containers reduce exposure but are not a proof against every breakout. Docker's daemon itself is privileged security-sensitive infrastructure. [Docker security model](https://docs.docker.com/engine/security/).

## Authorization rules

Pairing and session controls are defined in [communication](communication.md). Runtime checks actor/client, workspace, task, scopes, model profile revision and approval subject on every operation. Suggested scopes: `workspace.read`, `task.start`, `task.observe`, `task.control`, `changes.approve`, `commands.approve`; profile administration is a separate local operator grant. A request supplies IDs, not authority. No wildcard root/scope or network listener exposure.

One active task globally and one controller lease prevent cross-client races. BFF holds only the correct client/workspace delegation; native extension credentials never enter the webview. Expiry, rotation/revocation and control takeover invalidate pending approvals. Exact digest/expected revision plus transactional consumption prevent approval replay and two clients applying the same subject twice.

## Workspace and path policy

- Root registration is a trusted local gesture (CLI/IDE host), with canonical absolute path and OS volume/file identity. A web path suggestion is not a grant. Registered IDs hide absolute paths from normal browser operations.
- All tool paths are normalized workspace-relative paths. Reject absolute/drive/UNC/device paths, NUL, traversal, encoded path tricks, Windows alternate streams/reserved forms and ambiguous case/normalization collisions.
- Deny symlinks/junctions/reparse points in the root-to-leaf chain and hard-linked mutation targets in Phase 1. Recheck containment, parent identities and preimages at open/apply, including nonexistent create-file parents. `startsWith(root)` alone is not containment.
- Use platform-safe no-follow/anchored operations. A sequence of `realpath` checks followed by an unchecked path write is not a race-free design. Scoped M0 demonstrates static/recheck fixture behavior only. Before enabling production reads/writes, the relevant milestone must prove safe path handling on supported OSs; if necessary use a narrow trusted OS helper. If containment cannot be preserved through commit, file mutation stays unavailable on that platform. No cross-platform safety claim from string checks alone.
- Refuse overlapping writable registered roots and nested runtime state. Bind tools to the task's captured root identity; changed/moved roots require re-registration. Runtime serializes applies; external edits are still detected by hashes.
- Never auto-load project scripts, Node modules, Git config hooks, shell profiles or repository tool plugins into runtime. Code search is bounded text search first; it does not execute project code.

Read-only Git context uses constrained sandboxed Git with sanitized configuration, disabled external diff/textconv/hooks/fsmonitor, no network or repository-supplied helper execution. If no safe Git runner is available, return `sandbox_unavailable` for Git context instead of executing host configuration. This is not worktree/commit/push orchestration.

## Sensitive content and context

Default exclusions cover environment/private key/credential files, runtime state, `.git` internals, dependency/build/binary directories, oversized files and configured project secrets. Respect ignore rules as an additional exclusion, not the only boundary; repository config cannot weaken built-in denials. Sensitive denied reads/writes cannot be unlocked by a model message or broad task approval. Operator policy changes happen outside the task through local confirmation and revoke old grants/approvals.

Only selected excerpts and explicit safe context go to OmniRoute. Show file provenance/hashes and which target/profile receives them. Maintain coding histories by runtime/workspace/profile identity. Do not import general chat automatically or send previous gateway history to a newly adopted destination. Redact credential-like output and known configured secrets before event display/model replay; retain no raw secret-bearing stdout in public logs. Prompt injection filtering is defense-in-depth: the real barrier is policy/approval, not asking the model to behave.

## File changes

Every create/modify/delete becomes a byte-exact proposal with content-addressed artifacts and full diff, preimages, postimages, normalized paths and operation kinds. Approve exact digest once with 10-minute TTL, workspace/task/attempt/policy binding and current control lease. Deletes require a distinct explicit confirmation. No “approve all future changes” in Phase 1.

The runtime validates again before applying. IDE adapter blocks if any affected open buffer is dirty, and users save/discard explicitly; disk hashes remain authoritative across both clients. A changed file, path identity or proposal invalidates approval. Stage content outside the live root, journal intent and replace each file atomically where supported; record postimages and receipts. Multi-file sets can partially apply: mark interrupted, reconcile each entry and require review before continuing. Revert is a new approved proposal against current hashes, never an overwrite of later user edits.

## Controlled command/test/build execution

**Recommendation:** require a tested container-backed executor for generated/project commands. No unrestricted host shell fallback. The runtime can inspect/search/propose without that executor; commands remain visibly unavailable until installed/configured by the user after approval.

- Run commands against a filtered, size-bounded task copy, not the live project. No host home, credentials, SSH sockets, Docker socket, runtime data or live `.git` writable mount. Capture output files into proposals; a test script cannot modify the live project without review.
- Runtime owns executable/image mapping. Model proposes argv/cwd, not Docker arguments, mounts, privileges, URLs or shell wrapper code. Use argv execution without a host shell. Explicit shell scripts inside the sandbox are a separate high-risk approval; never `eval` on host.
- Default no network, non-root user, read-only container root, dedicated writable task/temp volumes, dropped capabilities, no-new-privileges, default security profile and bounded CPU/memory/PIDs/output/time. Do not use privileged, host networking, arbitrary images or an exposed daemon API. Pin approved images by digest; image acquisition is a separate operator step. [Docker run controls](https://docs.docker.com/reference/cli/docker/container/run/), [resource limits](https://docs.docker.com/engine/containers/resource_constraints), [network isolation](https://docs.docker.com/engine/network/drivers/none/).
- Every task command requires explicit digest-bound approval showing executable/argv, cwd, image/snapshot, timeout, resource and network policy. `npm test`/build scripts are untrusted code, even if their name appears harmless. Sanitized environment includes only declared non-secret values.
- Dependency preparation/network downloads require separate scoped operator approval/provisioning; Phase 1 tasks cannot request general network/host access. Caches must not introduce secret-bearing host mounts. A cold project needing unavailable dependencies reports a prerequisite instead of relaxing the sandbox.
- Host destructive/admin operations, live Git reset/clean/push, environment extraction and privilege escalation are denied, not merely hidden behind a scary label. Deletion inside a task copy does not authorize live deletion.
- Cancellation kills the owned container/process tree, bounds shutdown and verifies termination; no unrelated host process is killed. Unknown outcome is interrupted, not reported as cancelled successfully.

Initial budgets proposed for tests: one run, 20 model rounds/60 tools, 15-minute active task time, 10-minute approval TTL, command 60 seconds by default/300 maximum after explicit approval, 2 CPUs/2 GiB/128 PIDs, 1 MiB command output with visible truncation, individual file read 256 KiB, context 1 MiB before model-budget reduction, 20 files per proposal/2 MiB proposed text. Limit changes are operator policy revisions, not model arguments.

## User-visible evidence and release gates

Record ordered state/model/tool events, safe arguments/results, approval decisions, applied file receipts, command image/argv/cwd, exit status, truncation, denied policy and cancellation outcome. Logs are an audit aid, not tamper-proof against the OS owner. Set retention/explicit deletion for content artifacts; no model transcript/secret telemetry by default.

Required tests include traversal/UNC/ADS/case paths, symlink/junction swaps, stale/dirty files, hardlinks, code/output injection, expired/replayed/cross-workspace approvals, simultaneous decisions, profile changes, absent sandbox, container network denial, process-tree cancellation, disk-full/partial apply and crash before/after side effects. Security-sensitive operations fail closed on a capability gap; “approval” is not a substitute for isolation.
