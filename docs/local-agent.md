# Local Agent — M1

M1 adds a local, read-only workspace connection. `/projects` lists an explicitly registered workspace, previews permitted UTF-8 files and performs bounded literal search. `/agent/[taskId]` observes a deterministic structure inspection with durable events. **Inspection does not call a model.** General chat and OmniRoute management remain separate.

## Start

The Web App and Agent must run under the same OS user on the same computer. The tested runtime is Node **26.5.1 on macOS/arm64**. The runtime accepts Node `>=26.5.1 <27` on macOS/Linux; Linux has not been tested. Windows, hosted domains, remote workspaces and packaged installers are unsupported in M1. Building the Agent requires `cc` (for example, Apple Command Line Tools). Normal Next builds compile only the shared protocol and do not require the C helper.

From the OmniDesk directory:

```sh
npm ci
npm run build:agent
npm run dev -- --hostname 127.0.0.1 --port 3011
```

In another terminal:

```sh
npm run agent -- --workspace "/path/to/existing/project" --origin "http://127.0.0.1:3011"
```

1. Review the canonical workspace path and exact Web App origin printed locally. Type `REGISTER` to select that existing directory.
2. Open `/projects`. Enter the one-use code shown in the Agent terminal. Codes expire after five minutes.
3. Review the pairing request in that terminal and type `APPROVE` or `DENY`. A browser request alone cannot grant access.
4. Browse/search or start **Inspect project structure**. Reloading the task page replays saved events; it does not start a new inspection.

The origin must match scheme, host and port exactly. `localhost` and `127.0.0.1` are different origins. Keep Next loopback-bound. The runtime binds an ephemeral IPv4 loopback port; there is no browser-editable runtime URL.

## Stop, revoke and recover

- Type `PAIR` in the Agent terminal to generate another code; a new code invalidates the preceding challenge. After a rejected attempt, generate a fresh code. Failed redemption is rate limited to five attempts per minute.
- **Disconnect** in the browser revokes that client's grant when the runtime is reachable and clears the BFF session's grant. If the runtime is unreachable, the request reports failure and clears local credentials; use `REVOKE` in the runtime terminal to guarantee runtime-side revocation.
- Type `REVOKE` to revoke all runtime grants and interrupt their active inspection. Ctrl+C stops the runtime and its owned helpers.
- Runtime restart preserves IDs, grants and task events for the same registered root. Queued/running inspections become `interrupted`; they never restart automatically. A surviving BFF can rediscover the new port/channel key. A Next process restart loses in-memory grants and requires pairing again.
- One private state directory belongs to one registered canonical root/device/inode identity. To choose a different workspace, stop the runtime and use a **different private state directory**. M1 does not create roots or offer a workspace-change API.
- M1 has no task-history listing or resumable execution. Keep the inspection URL to revisit saved events after pairing. A new paired client for the same root may observe saved tasks; only the original client may cancel its task.

The default private directory is `~/.omnidesk-agent`. Set `OMNIDESK_AGENT_HOME` to the same absolute path in **both processes**, or use Agent `--state-dir` with the matching Web App variable. Do not put state inside the selected workspace or put a workspace inside state. State must be owned by the current user, mode `0700`; discovery/channel key are `0600`. A kernel lock prevents two runtimes sharing state and releases after a hard crash. Never publish or commit this directory. To reset, stop the runtime before removing its private state; this deletes its task history and grant hashes.

## Implemented boundaries

```mermaid
flowchart LR
  Browser[Browser: session cookie + CSRF] --> BFF[Next same-origin Agent BFF]
  BFF -->|Authenticated loopback HTTP| Runtime[Standalone Local Agent]
  Runtime --> Store[Private SQLite: tasks/events/grant hashes]
  Runtime --> Reader[Fixed descriptor-relative native reader]
  Reader --> Workspace[One registered read-only workspace]
```

The browser receives no runtime access/refresh bearer, channel key or absolute root. An HttpOnly, SameSite=Strict cookie identifies a bounded in-memory BFF session. Writes require exact Origin and a session CSRF token. Successful pairing rotates cookie and CSRF. Runtime requests require a private-channel HMAC with fresh timestamp/nonce plus an access grant for protected workspace/task data. The BFF validates a nonce-bound runtime response proof. Credentials remain in server memory/private files; SQLite stores grant hashes only.

The channel is **HTTP on loopback, not TLS or encrypted storage**. Request HMACs authenticate method/path/authorization/body digest; response proofs authenticate the peer and status, not a separately signed response body/SSE stream. This assumes a trusted local OS user and loopback stack. Malicious processes already running as that user, compromised Next/browser origin, administrator access and kernel compromise are outside this boundary. No CORS, browser-to-runtime transport or public relay exists. `/health` exposes only runtime identity/protocol.

Project reads traverse each parent through held directory descriptors with `openat`/`O_NOFOLLOW`, verify the registered root's identity, and reject symlinks, hardlinks and nonregular files. The native helper has only fixed project read/list and private-state lock modes: no user executable, shell, project config/plugin loading or project writes. This is an OS filesystem primitive, **not a general process sandbox**. Project content is displayed as text and is not executed.

## Limits and exclusions

| Area | M1 behavior |
| --- | --- |
| Workspace | One existing root per state; filesystem root/state overlap rejected; no create/switch UI |
| File access | Relative paths only; no traversal, drive/UNC/percent/backslash/control paths; UTF-8 text without NUL; 256 KiB per file |
| Exclusions | Common secret/config/build directories, `.env*`, private-key/database/log patterns; see `workspace/files.ts` for exact rules |
| Ignore rules | Root `.gitignore` positive simple `*`/`**` patterns only; no nested files, negation, escape or full Git semantics; max 300 rules, 512 characters each, 8 KiB total |
| Tree/inspection | Up to 500 permitted entries, 8 levels; native directory scan max 2,000 raw entries; exceeding bounds fails visibly |
| Search | Literal case-insensitive text; max 120-character query, 100 candidate files, 1 MiB decoded characters, 20 hits, 300 characters per excerpt; truncation indicator; unreadable files skipped |
| Helpers/tasks | Fixed reader timeout 3 seconds and output bound 1 MiB; one active inspection, timeout 30 seconds; queued/running terminal recovery on restart |
| Authentication | Access 15 minutes; rotating refresh with 8-hour absolute/30-minute idle limits; refresh reuse revokes the family |
| BFF | Up to 200 sessions, 8-hour absolute/30-minute idle limit; single local Next process; memory-only grants |
| Retention | Durable task/event/command receipts and hashes have no automatic pruning in M1; private state also stores the canonical root |

Known token forms are redacted from text previews/search. Exclusions and this narrow redaction are not comprehensive secret detection: allowed source files may contain sensitive text. M1 sends no project text to OmniRoute or any model. Do not treat partial `.gitignore` handling as an independent secret boundary.

An approval prompt remains pending in the terminal until answered; the BFF pairing request times out after 120 seconds. If it timed out, answer `DENY`, generate `PAIR` and retry. Automatic reconnect/backoff, task checkpoint resume, context assembly, model tool calling, reviewed patches, terminal execution and IDE clients belong to later milestones.

## API and source map

Browser prefix: `/api/agent/v1`. Native prefix: `/v1` (except `/health`). Browser authentication is session cookie; all browser POSTs additionally require same-origin + `X-OmniDesk-Csrf`. Native requests use the channel proof; workspace/task/revoke routes also require the short-lived runtime bearer. Refresh uses its body token.

| Method / browser route | Input | Result |
| --- | --- | --- |
| GET `/session` | None | `{connected, available, csrf}` and bootstrap cookie; `available` means private discovery exists, not a live health probe |
| POST `/pairing/redeem` | `{code}` | `{connected:true}` after local confirmation; native request adds fixed session origin |
| POST `/disconnect` | `{}` | `{connected:false}`; native `/revoke` |
| GET `/workspaces` | None | `{workspaces:[{id,name,readOnly:true}]}` |
| GET `/tree` | `workspaceId`, optional relative `path` | `{entries:[{name,path,kind}]}` |
| GET `/file` | `workspaceId`, `path` | `{path,content}` |
| GET `/search` | `workspaceId`, `query` | `{matches:[{path,line,text}],truncated}` |
| POST `/commands` | v1 envelope with UUID `commandId`, `workspaceId`, body `task.start`/`mode:inspect` or `task.cancel`/`taskId` | `{accepted,commandId,taskId,taskRevision}`; actor-bound deduplication |
| GET `/tasks/:id` | UUID | `TaskSnapshot` |
| GET `/tasks/:id/events` | Optional `afterSeq` | SSE `event:agent`, numeric `id`, JSON v1 event; closes when task terminates |

Errors are `{error:{code}}`: `invalid_request` 400, `unauthorized` 401, `forbidden` 403, `conflict`/`busy` 409, `limit_exceeded` 413, `unavailable` 503. No generic URL, absolute-path, model or command proxy exists.

- Wire decoders: `packages/agent-protocol/index.ts` (the implemented subset; the full architecture protocol remains a proposal).
- Runtime/CLI: `packages/local-agent/{server,cli,runtime}.ts`; auth: `auth/grants.ts`; storage schema/recovery: `storage/sqlite.ts`; kernel lock: `storage/lock.ts`; workspace policy: `workspace/files.ts`; OS helper: `native/reader.c`.
- BFF: `lib/server/agent/{handler,session,discovery,runtime-client}.ts`, `app/api/agent/v1/[...segments]/route.ts`.
- UI/adapter: `features/agent/`, `lib/adapters/agent.ts`, `app/(workspace)/{projects,agent/[taskId]}/page.tsx`.
- SQLite schema v1: `meta`, `grants`, `spent`, `tasks`, `events`, `commands`; task→events and grant→spent relationships, transactional receipts/events. Newer schema versions fail closed. No existing chat database is migrated.

## Verify

```sh
npm run build:agent
npm run test:agent
npm run build
npm run test:agent:ui
```

Agent tests use owned temporary roots/state and synthetic content. Browser fixtures use app port `3015`, control port `20241` and an ephemeral runtime port. Test-only code/approval helpers are not imported into production. Install the project's Playwright Chromium once if needed. See [M1 evidence](phase-1-architecture/m1-report.md) for verification status and deferred scope.
