# B. Proposed Phase 1 architecture

**Everything below is proposed.** Deployment: one computer, one OS user; web and IDE can attach to one runtime and the same workspace/task. One active task per runtime in Phase 1; additional starts return `busy`. Multiple clients are observers/controllers of that task, not concurrent agents.

## Runtime choice and components

Recommend an independent Node.js/TypeScript CLI/service using built-in HTTP plus SSE, not a new backend framework. It can be launched manually or as an explicitly approved extension action and survives UI reloads. Next stays the web BFF. The engine accepts typed model/store/tool/policy ports and has no Next, DOM or VS Code imports.

```mermaid
flowchart TB
  subgraph Clients[Two interfaces on the same machine]
    Web[Next web UI: general chat and agent tasks]
    View[IDE webview: chat, progress, diffs]
  end
  BFF[Existing Next BFF plus agent session adapter]
  Host[VS Code or Cursor extension host]
  subgraph Local[One Local Agent Runtime]
    API[Authenticated loopback API]
    Engine[Shared serial task engine]
    State[Local SQLite state and event journal]
    Policy[Workspace authorization and approval authority]
    Tools[Bounded read, search, proposal and apply tools]
    Exec[Container executor with isolated task copy]
  end
  Gateway[OmniRoute model gateway]
  Profile[One adopted gateway profile]
  Disk[Registered local project root]
  Web -->|same-origin JSON and SSE| BFF
  View -->|typed messages only| Host
  BFF -->|scoped native HTTP client| API
  Host -->|scoped native HTTP client| API
  API --> Engine
  Engine --> State
  Engine --> Policy
  Policy --> Tools
  Policy --> Exec
  Tools --> Disk
  Engine -->|portable gateway client| Gateway
  Profile --> Engine
  Profile --> BFF
```

General chat keeps its current route/protocol. Existing management stays in Next and never becomes a filesystem/terminal capability. The browser BFF forwards authorized task operations; it does not open arbitrary project paths or execute commands. Runtime credentials differ from OmniRoute credentials.

## Responsibility assignment

| Owner | Responsibilities |
| --- | --- |
| Web client | Project/session selection, task input, event projection, diffs and explicit decisions; no runtime secrets/localStorage grants |
| Next agent adapter | Local browser session, CSRF/Origin checks, scoped runtime delegation, streaming proxy; no engine |
| Extension host | Pairing, local workspace/selection context, dirty-document coordination, token custody, IDE diff UX; no direct model/tools execution |
| Runtime API | Native client authentication, workspace grants, runtime discovery/pairing, commands and replayable event subscription |
| Engine | Task/step transitions, context budget, model rounds, serial tools, approval waits, limits/cancellation and checkpoint resume |
| Workspace/policy layer | Canonical roots, deny rules, resource budgets, proposal hashes, single-use approvals, locks and apply reconciliation |
| Runtime persistence | Workspaces, paired grants, task conversations/runs, ordered events, steps, proposals/decisions and checkpoints |
| Executor | Approved commands in an isolated task snapshot; bounded output/process lifetime, no direct live-workspace mount |

SQLite is proposed for the runtime only; general chat browser storage remains intact. M0 observed native SQLite on the current host only; production driver/runtime choice remains a compatibility gate before runtime storage implementation. Private runtime data lives outside project roots. Use a single runtime process lock per OS user, transactional state/event writes and bounded artifact storage. Do not embed engine lifetime inside Next request handlers.

## Web and IDE flows

```mermaid
sequenceDiagram
  actor User
  participant UI as Web UI
  participant BFF as Next BFF
  participant RT as Local Runtime
  participant IDE as Extension Host
  participant Model as OmniRoute
  User->>RT: Register root and approve local pairing
  UI->>BFF: Exchange one-use pairing code
  BFF->>RT: Redeem bound challenge after local confirmation
  RT-->>BFF: Workspace-scoped grant
  BFF-->>UI: HttpOnly local session
  UI->>BFF: Start task with workspace and target ID
  BFF->>RT: Authorized versioned command
  RT->>Model: Bounded tool-capable model request
  RT-->>BFF: Sequenced task/tool events
  BFF-->>UI: Same-origin SSE
  User->>IDE: Pair and select the same registered root
  IDE->>RT: Subscribe after last sequence
  RT-->>IDE: Same persisted task/events
  UI->>BFF: Cancel or resolve exact approval
  BFF->>RT: Revalidate identity, version and grant
```

No sharing of browser cookies with the extension. Both pairing records can be granted the same workspace. The runtime enforces ownership/permissions on every event/read/action, including approvals from another client. A displayed task ID is not authorization.

## Task lifecycle

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running
  running --> waiting_approval
  waiting_approval --> running: approved or rejected tool result
  running --> cancelling: cancel or controller lease expiry
  waiting_approval --> cancelling: cancel
  queued --> cancelling: cancel
  cancelling --> cancelled: owned execution stopped
  cancelling --> interrupted: outcome needs reconciliation
  running --> interrupted: runtime crash or unknown side effect
  running --> completed
  running --> failed
  interrupted --> queued: explicit safe checkpoint resume
  cancelled --> queued: explicit resumable checkpoint only
  completed --> [*]
  failed --> [*]
```

Resume increments `attempt`, starts from a verified checkpoint and invalidates old pending approvals. It never restarts an unknown command or silently reapplies a patch. Failed/completed tasks require a new task to retry work; unsupported resume returns a conflict. Stream reconnection replays events only. UI disconnection is not itself immediate cancellation: a controller lease permits a brief reconnect window, then quiesces/cancels safely. Details are normative in [protocol](protocol.md).

## File proposal lifecycle

```mermaid
flowchart LR
  Draft[Tool proposes exact file bytes] --> Validate[Check root, sensitive paths and preimages]
  Validate --> Proposal[Persist immutable proposal and digest]
  Proposal --> Review[Show diff and operation list in either UI]
  Review -->|reject| Rejected[Persist rejection and tool result]
  Review -->|approve digest| Recheck[Consume decision once; recheck paths and bytes]
  Recheck -->|changed| Conflict[Conflict: new proposal and new review]
  Recheck -->|unchanged| Apply[Journal then atomic per-file replacement]
  Apply --> Receipt[Verify postimages and emit receipt]
```

Create, modify and delete all require review. Delete is a distinct operation with explicit confirmation. No command side effect can bypass this by mounting the live root: tests/builds run against a filtered task copy; resulting files can become new proposals. Multi-file application is journaled, not falsely advertised as one filesystem transaction. Recovery resolves partial application before another run; no automatic undo over intervening user edits.

## Operating limits and Phase 1 finish line

Suggested initial budgets: one active run, 20 model rounds, 60 tool calls, 15-minute task wall time excluding approval wait (approval expires in 10 minutes), 60-second command default/300-second approved maximum, bounded files/context/output. Precise defaults and revision-bound approvals are in [security](security-design.md). If a project exceeds a limit, return a structured limit result; no silent truncation/retry loop.

Phase 1 is complete only when both web and extension demonstrate read/search → proposed edit → approval/rejection → isolated test/build → visible result → cancellation/reconnect → supported checkpoint resume, against one compatible OmniRoute target, with existing chat/management regression tests preserved. Cursor and supported OS combinations need explicit test evidence.
