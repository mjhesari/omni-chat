# C. Repository-level design — proposed paths only

**M6 update:** bounded pure-read continuation, shared attempt budgets, controller leases and native unknown-effect reconciliation now have source implementation. See [M6 report](m6-report.md) for supported/unsupported modes and actual evidence; older absence statements remain historical.

**M5 update:** opted-in command proposals and explicitly confirmed isolated Node/npm profiles now have a bounded implementation; Docker/image provisioning is manual and default-off. See [M5 report](m5-report.md) for actual evidence/limits; older absence statements below are historical.

**M4 update:** opted-in model proposals and reviewed single-file effects now have source implementation. See [M4 report](m4-report.md) for actual scope, explicit default-disabled apply, cooperative editor guards, filesystem limits and final fixture evidence; broader baseline absence statements are historical.

**Historical target structure.** M2 delivered four core packages; M3 adds `agent-client` and `ide-extension` source packages, with editor acceptance pending. See [M2](m2-report.md) and [M3](m3-report.md) for actual paths/schema/ownership. Effects, execution and checkpoint modules below remain future work.

Recommend **one npm-workspaces repository**, retaining the Next app at root. Related engine/protocol changes need atomic review with web/extension adapters. Separate repositories would add version synchronization and duplicate test fixtures without an existing organizational need. Do not move working root folders into `apps/web`, introduce `src/`, or add Turborepo/Nest/Express just to host five packages.

No directories/packages in this tree are created by the planning task:

```text
app/, components/, features/, lib/            Existing root Next app stays
  app/api/agent/v1/                          New authenticated BFF adapters
  app/(workspace)/projects/                  Project selection/pairing view
  app/(workspace)/agent/[taskId]/            Task UI; separate from /chat
  features/agent/                            Task state, progress, approval/diff UI
  lib/server/agent/                          Session, trusted discovery, runtime proxy
  lib/adapters/agent.ts                      Same-origin protocol client
packages/
  agent-protocol/
    package.json, tsconfig.json
    index.ts, commands.ts, events.ts
    schemas.ts, proposals.ts                  Portable versioned decoding/types
  omniroute-client/
    package.json, tsconfig.json
    index.ts, framing.ts, errors.ts
    targets.ts, tools.ts, capabilities.ts     Portable transport, no UI/Next imports
    node/profile.ts                          Node-only private profile primitives
  agent-engine/
    package.json, tsconfig.json
    index.ts, ports.ts, loop.ts
    context.ts, state-machine.ts              Framework-independent task engine
  local-agent/
    package.json, tsconfig.json
    cli.ts, server.ts, runtime.ts
    auth/pairing.ts, auth/grants.ts
    api/commands.ts, api/events.ts
    workspace/roots.ts, workspace/files.ts
    workspace/search.ts, workspace/git.ts
    security/policy.ts, security/approvals.ts
    changes/proposals.ts, changes/apply.ts
    execution/container.ts
    storage/sqlite.ts, storage/recovery.ts
    storage/migrations/                       Future runtime migrations only
  ide-extension/
    package.json, tsconfig.json
    extension.ts, runtime-client.ts
    workspace-context.ts, diff-provider.ts
    webview/index.tsx                         Minimal adapter UI, no second engine
    test/                                    Extension-host tests
tests/agent/                                Integration and cross-client tests
docs/phase-1-architecture/                   This proposal
```

## Dependency direction

- `agent-protocol`: runtime-neutral schemas/types only.
- `omniroute-client`: web-standard fetch/streams for protocol primitives; a separate Node-only profile entry point, never bundled into browser/webview. No catalog or credential copy embedded in extension.
- `agent-engine`: depends on protocol and injected ports; does not import runtime filesystem, Node HTTP, Next, VS Code or browser APIs.
- `local-agent`: composes engine, protocol, gateway client, private state, workspace policy and command executor. Only this package runs project operations.
- `ide-extension`: depends on protocol/client transport; stable editor APIs in host only. Does not import engine or tool executors.
- Root Next app: imports protocol and client primitives; Next-specific server wrappers keep `server-only` guards. Agent BFF has no project-path IO/child-process imports.

Do not create a shared UI package until actual presentation duplication warrants it. General-chat presentational components can be separated from hooks when needed, while each adapter owns platform-specific controls. No need for a generic plugin registry, multiple engines or a universal repository database abstraction in the MVP.

## Build/configuration changes to plan

Current [tsconfig.json](../../tsconfig.json) includes `**/*.ts(x)`, so blindly adding packages would make Next typecheck extension/Node-specific files. After approval, introduce bounded package tsconfigs, root exclusions for package build/test sources, explicit package exports and independent builds. Browser exports must never resolve Node profile/storage entries. Choose compiled package output or Next transpilation deliberately; do not rely on `@/` root aliases inside packages.

[package.json](../../package.json) gains npm workspaces and targeted build/check scripts only when the first package is implemented. Keep existing Next scripts, route behavior and lockfile review. CLI uses a separately validated supported Node version; the VS Code embedded Node version must not determine runtime compatibility. No dependency installation/version upgrade is authorized in this planning task.

## Durable state proposal

One local SQLite database per runtime installation, with schema version/migrations and foreign keys:

- `workspaces` (canonical root identity, grant policy revision).
- `clients`, `grants` (hashed credentials, scopes, expiries/revocations).
- `conversations` (workspaceId, gateway profile identity; coding conversations only).
- `tasks`, `steps`, `events` (attempt/revision/status, ordered event sequence).
- `proposals`, `approvals`, `receipts`, `checkpoints`, `command_dedup`.

Large content blobs are bounded private artifacts referenced by hash/ID. Transactional dedup, status and event append must share a transaction. DB is not stored under the writable project root; credentials use OS secret storage where supported, otherwise explicit documented owner-only storage with no encryption claim. M0 tested native SQLite feasibility on the current host; the production driver and OS credential provider remain decisions before the relevant runtime milestone, not assumed current packages.

A single writer/process lock prevents two IDE windows starting duplicate runtimes. If a runtime already owns state, connect rather than launching another engine. General chat localStorage remains versioned and unchanged; coding history is identity-bound rather than importing every existing chat automatically.

## Shared gateway profile adoption

Keep legacy configuration behavior when agent mode is unused. On explicit adoption, select one canonical private profile path and stable profile ID, import existing approved gateway settings once without printing keys, and configure both Next and runtime to read it through the Node profile module. The runtime becomes the sole writer while adopted; Next settings writes delegate through a separately authorized local operator grant. If runtime is down, profile writes fail clearly, but Next may still read the canonical profile for general chat/management. There is no silent stale second copy.

Retain inference/management key separation. Engine receives an inference-only `ModelPort`, never the management key/profile object. Profile changes increment revision and invalidate capability evidence; running tasks are pinned to their revision and stop before another model round if it changes. IDE queries the same runtime profile/target projection, so it works when Next is stopped. Existing management UI still manages OmniRoute inventory, not a duplicated extension inventory.
