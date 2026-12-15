# Local Agent — project chat

`/projects` opens a local folder directly from the UI. The app starts its local runtime, shows the project name, repository and branch, and keeps model replies, follow-up messages, file previews and reviewed changes in one workspace. General chat and OmniRoute management remain separate workflows. The standalone Agent and `/agent/[taskId]` task view are still available for manual/IDE connections.

## Start

The Web App and Agent must run under the same OS user on the same computer. The runtime accepts Node `>=26.5.1 <27` on macOS/Linux. Windows, hosted domains, remote workspaces and packaged installers are unsupported. Building the Agent requires `cc` (for example, Apple Command Line Tools). `predev`, `prebuild` and `pretypecheck` compile the Agent and its native helpers automatically.

From the OmniDesk directory:

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3011
```

1. Open `/projects`; the folder browser opens automatically in the current OS user’s home folder, showing existing folders such as Desktop, Documents and Downloads. If closed, reopen it with **Browse folders**. Navigate into folders, use **System root**, **Home folder** or the clickable path, and choose **Select this folder**. Search filters folder names in the current location; hidden folders are optional. You can also enter an absolute folder path (or `~/Projects/example`) directly. Then choose **Open project**. Browsing lists directory names only and does not start a runtime or grant the model access; no separate workspace command or terminal pairing is needed.
2. The header shows the selected canonical folder, its name, repository name and branch when available. Recently opened folder paths are saved in browser storage for quick reopening; model credentials and runtime grants are never stored there.
3. Managed projects automatically prepare the saved live connection. The session shows the project/environment card in the center and keeps the project selector and model/combo selector below the message field. Session colors inherit the shared application theme. Select an existing model or combo from the same gateway inventory; there is no separate model definition for projects. If no live connection is saved, the message field remains editable and shows a link to `/settings/connection`; retry after saving the connection.
4. Describe a request and press **Enter** to send; **Shift+Enter** inserts a newline. IME composition and held Enter do not dispatch duplicate requests. Sending explicitly allows bounded project/conversation context and a synthetic model tool check if the selected model is not verified. That check uses model quota but sends no project files; failed checks still prevent task creation. There is no separate context checkbox or tool-check action blocking the composer. Preparation reads current gateway membership/revision for the exact selected ID, retries a changed-profile conflict at most once, and explains legacy runtime or removed-target cases without repeatedly probing or silently selecting a different target. Subsequent messages include bounded, redacted excerpts of up to six linked prior turns (8,000 text characters total); omitted turns and shortened excerpts are labeled. Prior answers do not prove current file contents or applied effects.
Each model task starts with a redacted directory overview (up to 4,000 serialized entry characters, with truncation marked). The model is told that the project is connected and should inspect it through workspace tools rather than request uploads. Directory listing accepts an omitted path, empty string, `.`, `./` or `/` as the selected project root; reads accept safe `./` prefixes. These aliases never grant access to the operating-system root or relax native link/root-identity/ignore/secret checks.

5. The session toolbar opens **Changes** and **Files**; the inspector is closed initially and opens when a new file change is proposed. **Changes** lists proposed and applied files. Review each exact before/after diff, then approve or reject in the UI. **Files** provides bounded browsing, text previews and search. Stop the active response before switching or closing a project.

Managed runtime state is stored under `~/.omnidesk-agent/projects/<identity>/` (override its parent with `OMNIDESK_PROJECTS_HOME`). Identity includes the canonical folder, device/inode and app origin. Reopening the same project restores up to the latest 50 tasks; a different project has separate history, grants, profile and file authority. Each project uses a private snapshot of the saved connection; **Model settings → Sync saved connection** explicitly updates it and invalidates prior model verification. This does not move ownership of the app's saved connection.

The Next process owns these runtimes. Closing a project revokes that browser grant; state remains available for reopening. Up to eight project runtimes are kept in memory, and idle runtimes older than 30 minutes can be closed when another project opens. Stopping Next stops its runtimes; unfinished tasks become interrupted on reopening and do not replay automatically. UI approvals retain the existing Origin/CSRF, signed channel, controller lease, proposal digest and native file checks. Container command execution is not enabled for managed projects.

## Optional standalone / IDE agent

The remaining terminal workflow and historical milestone notes describe a manually started runtime. After building the Agent (or running `npm run dev`), use another terminal:

```sh
npm run agent -- --workspace "/path/to/existing/project" --origin "http://127.0.0.1:3011"
```

1. Review the canonical workspace path and exact Web App origin printed locally. Type `REGISTER` to select that existing directory.
2. Open `/projects` → **Connect to an existing agent**. Enter the one-use code shown in the Agent terminal. Codes expire after five minutes.
3. Review the pairing request in that terminal and type `APPROVE` or `DENY`. A browser request alone cannot grant access.
4. Browse/search and use project chat. Existing `/agent/[taskId]` links replay saved events without starting another task. **Start fresh inspection** explicitly creates a new inspection ID; **Refresh status** only replays the old run.

The origin must match scheme, host and port exactly. `localhost` and `127.0.0.1` are different origins. Keep Next loopback-bound. The runtime binds an ephemeral IPv4 loopback port; there is no browser-editable runtime URL.

## Ask your project — M2

After updating, rebuild and restart the Agent and Web App. The Agent upgrades its own SQLite v1 schema to v3 under the existing singleton lock (M2 added mode/details in v2; M3 adds an independent control revision); chat storage is not migrated. Older binaries reject v3 state, so back up private state before any planned downgrade.

1. Configure OmniRoute in **Settings → Connection** and pair this browser as above.
2. In **Ask your project**, choose **Enable shared Agent connection**. Review the destination, input/output limits and profile action in the terminal; type `APPROVE` to adopt. This does not start inference or send workspace text.
3. Select an existing model or combo. First send checks that selected route using at most two synthetic inference requests and requires a valid tool/result round trip. The exact combo ID is sent to OmniRoute, which owns its routing and fallback configuration. This check observes the selected route; every later response still undergoes tool-envelope validation. An invalid fallback response cannot execute a tool group.
4. If the ID is absent from public discovery, open **Independent model missing?** and enter its exact ID. For example, the user-selected `groq/openai/gpt-oss-20b` passed the real synthetic tests but was absent from the observed public list. This explicit route checks the current management inventory, requires another terminal approval for that exact model, then performs the same synthetic check. It requires management read access and never changes OmniRoute's visibility settings. A verified operator entry is private capability evidence, not a second catalog; management availability is rechecked before a task.
5. Enter a question, explicitly allow bounded permitted workspace excerpts to reach that model, then choose **Start read-only task**. No file is attached automatically. The model may invoke only `workspace_list`, `workspace_read`, `workspace_search`.
6. Observe safe tool names/status, streamed plain-text answer and failure/cancel states. **Cancel inspection** currently stops either task mode. Reload/refresh replays existing events without another inference request; leaving the page alone does not cancel the independently running task.

Model text is displayed as escaped plain text, including any Markdown syntax; rich agent Markdown rendering is not implemented. Tool results carry relative source path, line range, SHA-256 of observed file bytes and a truncation flag. Directory/search results are bounded and labeled untrusted. Repository text cannot grant another capability.

M2 limits are 24,000 serialized context characters (not a token estimate), 1,024 requested output tokens per turn, 6 model turns, 12 tool calls total, 4 per turn and 120 seconds per task. Read excerpts are at most 200 lines/8,000 characters; directory results at most 100 entries. Context exhaustion stops visibly; no hidden summary or transcript truncation is performed. Output projection holds a small tail for known-credential redaction; short answers may appear only at turn completion. No automatic retry or fallback model is selected.

## Shared connection ownership

Before adoption, existing app/environment connection behavior is unchanged. Adoption writes one canonical owner-only `gateway-profile.json` under Agent state. The app connection file becomes a private v2 pointer to it; credentials are not copied into browser storage or SQLite. The runtime is the sole canonical writer. Next can read this profile for general chat/management when the Agent is stopped, but adopted connection saves require a paired session, a running Agent and local terminal approval. Inference-only profile data reaches the engine; management credentials remain in operator-side configuration/lookup code.

Profile changes generate a new revision and invalidate prior model evidence. Evidence is also bound to the client adapter's tool-contract version. A task pins its revision and checks it before another model/tool round. Current in-flight requests may finish, but no subsequent round proceeds with a changed profile. Every later task still needs explicit workspace-context consent.

Adoption is staged: the runtime first prepares an inactive profile; Next atomically replaces its legacy file with the pointer; a commit activates model tasks. A crash before pointer replacement leaves legacy settings authoritative and the prepared profile inactive. If the pointer was written but commit failed, retry **Enable shared Agent connection** to commit that same profile. A concurrent legacy settings change produces a conflict instead of silently adopting stale settings. No automatic backup containing duplicate credentials is retained. **Do not remove the adopted canonical profile as a routine reset:** the pointer depends on it; preserve a private backup or consciously reconfigure the connection first.

## Stop, revoke and recover

- Type `PAIR` in the Agent terminal to generate another code; a new code invalidates the preceding challenge. After a rejected attempt, generate a fresh code. Failed redemption is rate limited to five attempts per minute.
- **Disconnect** in the browser revokes that client's grant when the runtime is reachable and clears the BFF session's grant. If the runtime is unreachable, the request reports failure and clears local credentials; use `REVOKE` in the runtime terminal to guarantee runtime-side revocation.
- Type `REVOKE` to revoke all runtime grants and interrupt their active inspection. Ctrl+C stops the runtime and its owned helpers.
- Runtime restart preserves IDs, grants, shared profile, revision-scoped model evidence and task events for the same registered root. Queued/running tasks become `interrupted`; they never restart automatically. A surviving BFF can rediscover the new port/channel key. A Next process restart loses in-memory grants and requires pairing again.
- One private state directory belongs to one registered canonical root/device/inode identity. To choose a different workspace, stop the runtime and use a **different private state directory**. M1 does not create roots or offer a workspace-change API.
- Project chat lists the latest 50 tasks for the selected root. Keep the inspection URL to revisit standalone inspection events after pairing. A new paired client for the same root may observe saved tasks; the current controller may cancel. Another paired client must explicitly take control using the independent CAS control revision first.

The default private directory is `~/.omnidesk-agent`. Set `OMNIDESK_AGENT_HOME` to the same absolute path in **both processes**, or use Agent `--state-dir` with the matching Web App variable. Do not put state inside the selected workspace or put a workspace inside state. State must be owned by the current user, mode `0700`; discovery/channel key are `0600`. A kernel lock prevents two runtimes sharing state and releases after a hard crash. Never publish or commit this directory. To reset, stop the runtime before removing its private state; this deletes its task history and grant hashes.

## Implemented boundaries

```mermaid
flowchart LR
  Browser[Browser: session cookie + CSRF] --> BFF[Next same-origin Agent BFF]
  BFF -->|Authenticated loopback HTTP| Runtime[Standalone Local Agent]
  Runtime --> Store[Private SQLite: tasks/events/grant hashes]
  Runtime --> Reader[Fixed descriptor-relative native reader]
  Reader --> Workspace[One registered read-only workspace]
  Runtime -->|Consented bounded context| Gateway[OmniRoute model gateway]
```

The browser receives no runtime access/refresh bearer or channel key. Managed project views display the canonical folder explicitly selected by the local user. An HttpOnly, SameSite=Strict cookie identifies a bounded in-memory BFF session. Writes require exact Origin and a session CSRF token. Successful pairing rotates cookie and CSRF. Runtime requests require a private-channel HMAC with fresh timestamp/nonce plus an access grant for protected workspace/task data. The BFF validates a nonce-bound runtime response proof. Credentials remain in server memory/private files; SQLite stores grant hashes only.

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

Known token forms are redacted from text previews/search; model context additionally removes the adopted inference/management key values. Common credential stores such as `.npmrc`, `.netrc`, `.docker`, `.kube`, `.azure`, `.gnupg`, `.envrc` and `.direnv` are excluded. This remains best-effort filtering: allowed source files may contain sensitive text. M2 sends permitted excerpts only after explicit task consent. Do not treat partial `.gitignore` handling as an independent secret boundary.

CLI approval prompts expire after 110 seconds. Pairing/BFF adoption waits at most 120 seconds; model probes also have a bounded deadline, so approve promptly. If a browser operation timed out, do not approve its stale prompt; answer `DENY` and retry explicitly. `REVOKE` cancels a pending confirmation and revokes grants immediately. Automatic reconnect/backoff, checkpoint resume, reviewed patches, terminal execution and IDE clients remain later work.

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

M2 adds authenticated `GET /gateway`, `POST /gateway/adopt` (`{revision}` from saved app settings), `POST /gateway/probe` (`{modelId,revision,consent:true,operatorSelected?:true}`). The BFF never accepts gateway keys/URLs in these bodies. Native-only profile preparation/commit/update routes are fixed and locally approved; browser connection saves delegate through existing `/api/connection`. A read task's start body is `{type:"task.start",mode:"read",modelId,profileRevision,prompt,allowWorkspaceContext:true}`. New safe events are `assistant.delta`, `tool.started`, `tool.completed`, `task.error`; snapshots include read mode/model/revision/prompt/answer. New errors: `model_unverified` 409, `context_limit` 413, `invalid_model_response` 502, `gateway_error` 503. Raw provider errors/reasoning/transcripts are not exposed.

- Wire decoders: `packages/agent-protocol/index.ts` (the implemented subset; the full architecture protocol remains a proposal).
- Runtime/CLI: `packages/local-agent/{server,cli,runtime}.ts`; auth: `auth/grants.ts`; storage schema/recovery: `storage/sqlite.ts`; kernel lock: `storage/lock.ts`; workspace policy: `workspace/files.ts`; OS helper: `native/reader.c`.
- BFF: `lib/server/agent/{handler,session,discovery,runtime-client}.ts`, `app/api/agent/v1/[...segments]/route.ts`.
- UI/adapter: `features/agent/`, `lib/adapters/agent.ts`, `app/(workspace)/{projects,agent/[taskId]}/page.tsx`.
- SQLite schema v2: existing tables and relationships remain; tasks add `mode` and bounded JSON `details`. Model evidence lives in revision-keyed `meta` records. Raw model transcripts/tool results remain memory-only; safe answer/events persist. Newer schema versions fail closed. No existing chat database is migrated.
- Portable model/client code: `packages/omniroute-client/`; Node-only profile/operator entries are separated from portable framing/transport. Portable serial engine and fixed schemas: `packages/agent-engine/`; runtime composition/tools: `packages/local-agent/model/`.

## Verify

```sh
npm run build:agent
npm run test:agent
npm run build
npm run test:agent:ui
```

Agent tests run serially against owned temporary roots/state so fixture load does not compete with the unchanged three-second native-reader limit. Browser fixtures use app port `3015`, control port `20241`, ephemeral runtime/model-gateway ports. Test-only code/approval helpers are not imported into production. Install the project's Playwright Chromium once if needed. See historical [M1 evidence](phase-1-architecture/m1-report.md) and current [M2 evidence](phase-1-architecture/m2-report.md).

Optional explicit synthetic probe, with no persistent capability grant or project-file access:

```sh
node scripts/probe-agent-model.mjs --model "provider/model" --consent
# For an explicitly selected management-visible direct model absent from public discovery:
node scripts/probe-agent-model.mjs --model "provider/model" --consent --operator-selected
```

Each successful invocation consumes two small inference requests. It uses saved server configuration, prints only safe status/model metadata and does not populate the real runtime's capability cache. The normal UI check/terminal approval is still required for runtime activation.

## IDE adapter — M3 source preview

See [IDE installation and manual smoke checks](../packages/ide-extension/README.md) and [M3 implementation/validation status](phase-1-architecture/m3-report.md). Build/restart the Agent after updating. IDE uses the same registered workspace/profile and private signed transport without Next; secrets stay in Extension Host/SecretStorage. Web → Projects lists shared recent tasks; opening a task only replays state. Explicit control takeover changes the current owner without starting another model request.

M3 adds authenticated native-only `POST /v1/workspace/bind` with `{root}` (canonical registered path identity match) and `GET /v1/tasks?workspaceId=<uuid>` returning `{tasks:[{taskId,workspaceId,mode,status}]}` (last 50). Only task listing is exposed through the existing Web BFF, with its session authorization. Snapshot adds `controlRevision`/viewer-relative `canControl`; `task.acquire-control` accepts `{taskId,expectedControlRevision}` and records a `task.control` event. Optional `contextRefs` on read start contains relative path, SHA-256 and bounded line range, never editor bytes. SQLite schema is v3; no chat schema change. Timed renewable leases/resume remain M6.

No extension/VSIX/runtime behavioral checks were run during M3 under the new AGENTS verification rule; prior M1/M2 tests are not evidence for M3. No model probe, real workspace registration or profile adoption was performed automatically.

## Reviewed file proposals — M4

Build/restart the Agent after this update (`npm run build:agent`). SQLite migrates to **v4** under its existing lock; older binaries reject this schema. Back up private state before any intended downgrade. The default remains read/proposal-only. To enable individual effects, start locally:

```sh
npm run agent -- --workspace "/path/to/project" --origin "http://127.0.0.1:3011" --file-changes reviewed
```

1. In Web → Projects, explicitly allow **file-change proposals**, or choose the proposal task mode in the IDE native picker. The selected model or combo needs successful tool evidence; pending verification happens on first send. This grants proposal capability only.
2. Start a question with the existing context consent. Model tools can store up to eight immutable single-file proposals. No file changes while inference runs.
3. After the model completes, review exact before/after and line diff on its task page, or IDE → **Review file changes** using the native diff editor. Refresh shared task/proposal state as needed.
4. Current controller may reject, or approve an exact digest/control revision. Takeover requires a fresh decision by the new controller; an in-flight old approval is invalidated. Delete has a distinct explicit confirmation. Save/close affected buffers in **all** editors.
5. Review the escaped path/operation/hashes/digest in the Agent terminal and type `APPROVE` or `DENY`. Rechecks enforce current grant/profile/control, ten-minute expiry, clean/fresh IDE reports and exact on-disk preimage. A repeat decision cannot apply twice.
6. Inspect applied/conflict/interrupted state. Never replay interrupted effects; inspect the actual disk image, then request a fresh reviewed proposal for repair/rollback. There is no automatic multi-file transaction, rollback or model continuation.

Only UTF-8 files up to 32 KiB per image, existing parents and permitted non-hidden paths are supported; binary, symlink/hardlink, BOM, ignored/sensitive and instruction files are refused. Ordinary mode bits are retained, but replacement does not preserve ACLs/xattrs/inode identity. See the [M4 security limits](phase-1-architecture/m4-report.md), including the final external-writer race and cooperative IDE guard boundary.

Registered IDE guards persist. A dirty target or report older than 30 seconds fails closed. Reconnect the same IDE and report clean buffers; if an IDE session is gone, save/close **every** affected editor first and explicitly type `CLEAR_EDITORS` in the terminal. This overrides remembered guards and does not approve a file change.

New APIs (native bearer/HMAC; Web equivalents retain session/CSRF):

| Route | Contract |
| --- | --- |
| GET `/v1/changes?taskId=<uuid>` | `{proposals:ChangeProposal[],applyEnabled:boolean}`; exact images only for this registered workspace |
| POST `/v1/changes/decide` | `{proposalId,digest,expectedControlRevision,decision:"approve"\|"reject",confirmDelete:boolean}`; terminal approval required for enabled apply |
| POST `/v1/editor-state` | Native host only: `{dirty:string[]}` relative paths; no BFF/webview bridge |

`change.proposed` / `change.resolved` events contain proposal IDs; fetch the safe artifact list separately. `readOnly:true` in the legacy workspace browse projection still describes direct tree/file/search tools; it is not an apply capability. `/changes` reports actual apply enablement. No write endpoint accepts bytes from a browser/IDE decision body.

## Isolated tests and builds — M5

Build/restart the updated Agent; private runtime schema is now **v5**. Executor is disabled unless all native operator flags are supplied:

```sh
npm run agent -- --workspace "/path/to/project" --origin "http://127.0.0.1:3011" \
  --docker-executable "/absolute/path/to/docker" \
  --docker-socket "/absolute/path/to/local-docker.sock" \
  --executor-image "sha256:<full-existing-local-image-id>"
```

Image must already exist locally, be Linux, have `/usr/local/bin/node` (and `/usr/local/bin/npm` for npm profiles), have no declared volumes and pass the documented public-ENV allowlist. Use a trusted image without baked credentials. No automatic image pull/build, dependency install, registry login or Docker settings change occurs. The socket must be local Unix; browser/model cannot configure it. Docker access itself is privileged native authority. `--file-changes reviewed` is separately required to apply any later artifact proposal.

1. Opt into **isolated test/build proposals** in Web → Projects, or choose that task mode in IDE. Model may propose `node --test`, `npm run test` or `npm run build`, with no custom arguments/environment/cwd.
2. Once its task completes, review exact command, full pinned image ID, filtered snapshot digest, selected/omitted file counts and limits. Approve in the current client/controller, then `APPROVE` in the Agent terminal. If Docker/image is unavailable or source changed, execution fails closed.
3. Output and exit result appear in Web's isolated-execution section and IDE → **Review command execution** / **OmniDesk · Isolated execution** output. Output is untrusted text, not a host terminal or model reasoning. Refresh artifact proposals after completion. Cancellation removes the owned container; revoke stops owned execution as well.
4. Any collected source modifications need a new M4 diff review/approval; the container never mounts the live root. Missing outputs are only interpreted as deletions when collection reports no omissions. Unknown/interrupted outcomes are never replayed.

The source copy excludes ignored/sensitive/hidden/unsupported/known-secret files and dependencies; at most 128 UTF-8 files, 32 KiB/file and 1 MiB total. Snapshot is not a full checkout. The fixed copy runs in noexec tmpfs with no network/mounts, nonroot/read-only rootfs/no capabilities, 1 CPU, 256 MiB memory+swap, 64 PIDs, 60 seconds and 32,768 output characters. No automatic offline dependency cache is prepared. Native/executable workspace binaries, large repos/builds and ordinary Next projects requiring omitted dependencies may fail; this milestone does not claim all builds work.

New endpoints (native HMAC/bearer; matching BFF routes retain session and CSRF):

| Route | Contract |
| --- | --- |
| GET `/v1/executor` | Safe availability/profile/image/limit metadata; no socket, CLI path or credentials |
| GET `/v1/executions?taskId=<uuid>` | Up to four command artifacts with output/status/exit and M4 artifact IDs |
| POST `/v1/executions/decide` | `{executionId,digest,expectedControlRevision,decision:"approve"\|"reject"\|"cancel"}` |

Startup marks recorded running executions interrupted and attempts cleanup only of their recorded owned container names. If Docker cleanup cannot be confirmed, inspect/remove that specific `omnidesk-<execution-id>` container manually; never prune unrelated Docker state. See [M5 report](phase-1-architecture/m5-report.md) for evidence, residual trust boundaries and unverified editor behavior.

M5 final evidence: static checks, Agent build, focused synthetic regressions and two real temporary-container cases completed without remaining failures. The real fixture included a dependency-free npm build; it does not establish support for arbitrary Next builds requiring excluded dependencies. [Full evidence and image identity](phase-1-architecture/m5-report.md).

## Recovery and expiring control — M6

Rebuild/restart the Agent and update Web/IDE clients together; private schema is now **v6**. Older clients do not renew leases and will lose control after 60 seconds. Startup expires old leases; it does not restart a model or effect. A BFF restart still requires re-pairing because browser sessions live in server memory.

1. Owning task pages/panels renew control every 20 seconds. Closing, suspending or losing that UI lets control expire. Running inference/owned commands are stopped; exact stop timing includes timer/transport latency. Existing operation deadlines still apply.
2. Reload/attach restores history only. If control expired, choose **Take control** explicitly; this issues a new revision/lease without starting inference. A stale client cannot renew or approve against the old revision.
3. On a cancelled/interrupted **pure read** task, open **Recovery and budget** / IDE **Recovery / Continue**. If a complete read-round checkpoint exists, review omissions and remaining lineage budget and explicitly consent to another model request/context transmission. Continue opens a new task ID; the parent links to it.
4. Retained file hashes, original selected context, profile, workspace and current controller must still match. Partial assistant streams and unfinished tool groups are not resumed. Limits across all attempts are 3 attempts, 6 requests, 12 tools and 64k output characters. Checkpoint text is deterministic prior read observations with provenance/truncation, not a semantic summary or current-source guarantee.
5. Effect-capable tasks, inspect mode, failed/completed tasks, missing/consumed checkpoints and exhausted budgets show an unsupported reason. File/command effects never replay. A new task is a new consent/budget scope, not automatic recovery.
6. For unknown outcomes, inspect on-disk pre/postimages and the specific owned container. Use `RECONCILE <task-id>` in the Agent terminal and approve that inspection record. Pending cleanup blocks acknowledgment. The record does not mark an unknown effect successful, replay it, rollback or unlock effect-task continuation; request a new reviewed repair proposal as needed.

New protocol:

| Contract | Fields |
| --- | --- |
| GET `/v1/recovery?taskId=<uuid>` | Supported reason, checkpoint revision, attempt/shared budgets, omitted/truncated metadata, optional next task ID; same BFF route |
| `task.renew-control` through `/commands` | `{taskId,expectedControlRevision}`; same current actor and unexpired lease required |
| `task.resume` through `/commands` | `{taskId,checkpointRevision,expectedControlRevision,allowWorkspaceContext:true}`; returns a fresh task ID, command-ID deduplicated |
| Task snapshot additions | `leaseExpiresAt`, `attempt`, optional `resumedFrom`; existing viewer-relative `canControl` |
| Events | `task.checkpoint` with revision; `task.resumed` with next task ID |

All valid stored event cursors remain available because no retention pruning was added. Invalid future/duplicate-query cursors are rejected. Replay cannot start work. See [M6 report](phase-1-architecture/m6-report.md) for exact scope and remaining acceptance limits.

M6 final checks leave no unresolved failure. The one historical test expecting cancelled-task takeover to fail was updated: explicit takeover is now permitted for recovery, and must leave the cancelled task unexecuted. Full evidence and unverified UI/provider/platform cases are in the [M6 report](phase-1-architecture/m6-report.md).

## Release audit — M7

See [M7 gate report](phase-1-architecture/m7-report.md) and [scope/evidence matrix](phase-1-architecture/m7-release-matrix.md). This is a local preview, not a claim that every original Phase 1 feature or platform is supported. Production build and VSIX generation do not themselves certify editor workflows or publish anything.

Release checks use only fixtures: distinct loopback ports, temporary workspace/state/config, synthetic gateway responses and an already-present pinned container image. The existing-editor smoke harness installs only into a temporary profile and removes its owned test state. Never point a fixture at actual Agent state/project data. Follow current AGENTS.md and explicit phase-specific test authorization before running broad checks.

Operator lifecycle: stop Agent with Ctrl+C; revoke grants with `REVOKE`; save/close editors before `CLEAR_EDITORS`; inspect unknown effects before `RECONCILE <task-id>`. Keep private state outside the selected workspace and back it up before schema downgrade/reset. Stop Runtime before manually removing state; this deletes retained history/grants/checkpoints. No retention/pruning policy or automatic rollback is provided.

No public license/deployment/installer approval accompanies this audit. Code/image/daemon trust and unsupported Git/multi-root/effectful continuation remain in the release matrix.

## Structure inspection results

Structure inspection uses its own bounded scanner instead of the text-search walker's 500-entry limit. It lists up to 10,000 permitted entries, visits up to 1,000 directories, descends to depth 12 and has a 20-second soft budget inside a 30-second runtime deadline. Each directory uses the native reader's existing 2,000-entry budget; a directory exceeding that budget is reported as skipped, even at the project root. Ordinary model/UI listings keep their 500-entry budget. File contents are not read by this scanner. Existing ignore, secret, link and root-identity policies still apply.

Reaching a budget or an unreadable nested folder produces a completed **partial** result with file/directory counts, coverage limits and up to 20 uninspected path examples. It never claims all source was inspected. An unreadable root still fails and records its safe error code. Results and coverage metadata persist with the task and replay on reload. Earlier failed tasks without recorded errors remain unchanged; explicitly start a fresh inspection to use the new scanner.
