# Web / IDE ↔ Local Runtime communication

**Proposed; local topology confirmed by the user.** Never apply this local design unchanged to a hosted app.

## Alternatives considered

| Approach | Benefits | Problems in this project | Decision |
| --- | --- | --- | --- |
| Browser directly calls loopback HTTP | Fewer hops | CORS, mixed-content/local-network permissions, browser token custody, discovery and hostile-site requests | Not Phase 1 default |
| Browser directly uses loopback WebSocket | Bidirectional channel | Same locality/TLS/auth issues; upgrade Origin checks and replay still needed | No clear gain for this MVP |
| Same-origin browser → local Next BFF → native loopback HTTP/SSE | Existing boundary, no browser CORS hop, normal cancellation/replay | Requires Next local to runtime; BFF must authenticate/delegate and avoid request-lifetime task ownership | **Recommended** |
| Unix domain socket / Windows named pipe | OS-local access controls | Platform-specific ACL, path and HTTP client handling | Future transport adapter; not required for first slice |
| Runtime stdio child owned by each UI | Simple extension bootstrap | Duplicate engine processes, loss on UI exit; web/IDE cannot easily share one task | Reject as runtime lifecycle |
| Agent-initiated outbound WSS relay | Works for hosted web/NAT without inbound port | Requires service identity/accounts, relay authentication, hosting and new data custody | Required redesign if hosted topology is later selected, outside confirmed local MVP |

Browser local-network policies are changing and involve secure-context permission checks in supporting browsers. CORS alone is not a reliable authorization mechanism. Avoiding the cross-origin browser-to-device hop removes that dependency from this local topology; it does not eliminate same-origin XSS risk. [Chrome guidance](https://developer.chrome.com/blog/local-network-access), [MDN LNA reference](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Local_network_access).

## Listener and discovery

Runtime binds a literal loopback interface only, never `0.0.0.0` or an advertised LAN address. Choose an ephemeral port; write a per-user private discovery record with runtime ID, protocol versions, address/port and PID, **no bearer secret**. Lock the runtime state directory so web and IDE connect to one process. Reject unexpected Host and any browser Origin on the native runtime API; no wildcard CORS and no cookie authentication there. All substantive methods require a runtime grant.

Next's server reads trusted discovery locally. Browsers cannot pass an arbitrary runtime URL, port, headers or upstream destination. The extension uses the same record and explicitly confirms an unfamiliar runtime identity. Discovery is a locator, not proof of authentication. A different local unprivileged OS account must not read the state/grants; an already compromised same-user account or privileged administrator is outside the boundary.

Native HTTP on loopback is chosen for cross-platform simplicity. TLS is required for any future non-loopback channel; this plan does not propose installing local root certificates. IPv6 support is a separately tested listener; no assumption that an IPv4-only binding also covers `::1`.

## Explicit workspace and session pairing

1. User starts the runtime CLI. A root is selected through CLI/native user action, not by a repository script or automatic extension activation. For “create project,” the user selects/confirms a parent locally and a single child name; runtime creates it only after approval. Web input may suggest a path but cannot enumerate or authorize it.
2. Runtime canonicalizes/registers that root and displays its path, stable workspace ID and runtime identity locally. Browser APIs thereafter use workspace IDs and relative paths, never arbitrary absolute paths.
3. User requests a pairing challenge for an exact local web origin or IDE client. Generate a random ≥128-bit one-use code with 5-minute TTL. Store a hash and allow at most five failed redemptions, with rate limiting. No secrets in URLs, logs or discovery files.
4. User pastes code into the web pairing form or extension host command. The browser posts to same-origin BFF with Origin/CSRF checks; the extension host posts natively. Runtime displays client identity/origin, workspace and requested scopes locally and requires explicit confirmation. Redemption is held pending that confirmation; it cannot grant access by itself.
5. Runtime returns a scoped client grant. For web, the BFF keeps runtime credentials server-side and creates a random HttpOnly, SameSite=Strict local session cookie bound to that origin, principal, runtime and grant. Browser receives no runtime bearer. For IDE, extension host stores its refresh credential in SecretStorage and keeps access credentials in host memory, never in webview messages.
6. Each additional workspace needs a new explicit scope grant. Pairing one root never grants its parent, siblings or other user's roots. Browser and IDE can be separately authorized to the same workspace and task.

There are no existing OmniDesk accounts to reuse. The new local principal is bound to the runtime installation/OS user plus paired client; presenting an arbitrary account/principal ID is never accepted as identity. The first pairing route is public only for bounded challenge redemption, not file/model/task access.

## Expiry, revocation and reconnect

Proposed defaults: access tokens 15 minutes; rotating, single-use refresh credentials with 8-hour absolute lifetime and 30-minute idle expiry. Runtime stores hashes and revocation state. Every command and stream rechecks workspace/client scope; revocation closes streams, invalidates approvals and stops/quiesces owned work. Concurrent refresh requests serialize per client; reuse revokes that refresh family. A BFF restart loses in-memory browser sessions and requires re-pairing, rather than trusting a stale cookie.

Cookies use Secure on HTTPS. The explicitly loopback HTTP development deployment cannot claim HTTPS cookie transport protection; use a distinct local cookie name (not a falsely prefixed `__Host-` cookie), HttpOnly, strict SameSite, exact origin and CSRF token checks. Never expose this mode on the network.

Use JSON POST commands and authenticated `fetch` SSE for events. `afterSeq` enables durable replay; `commandId` deduplicates writes. Heartbeats detect broken transport, exponential reconnect backs off to 10 seconds, and credential expiry causes explicit reauthentication. A controller lease renews every 10 seconds and expires after 60 seconds without renewal; another authorized client can explicitly take over with compare-and-set. Lost leases cancel live model/command execution and park the task at a reconciled checkpoint. Observing a stream is not acquiring control.

A closed SSE response cancels only that subscription; a `task.cancel` command is the authority for immediate task cancellation. This differs intentionally from current request-owned general chat. [Protocol semantics](protocol.md) define replay/lease/resume behavior.

## Proposed route mapping

| Client surface | Native runtime operation |
| --- | --- |
| `/api/agent/v1/pairing/redeem` | `/v1/pairing/redeem` (pending local confirmation) |
| `/api/agent/v1/commands` | `/v1/commands` with workspace-scoped delegated identity |
| `/api/agent/v1/tasks/{id}` | `/v1/tasks/{id}` snapshot |
| `/api/agent/v1/tasks/{id}/events?afterSeq=N` | Same task's replay/live subscription |
| `/api/agent/v1/workspaces`, `/models` | Authorized safe projections only |

These routes do not exist today. New Next handlers keep `authorizeLocal()` and add `requireAgentSession()` and action/CSRF validation. The BFF maps an authenticated local session to a runtime-issued delegated grant; it never accepts a client-supplied `principalId`/grant as authority. General chat/management routes retain their existing contracts; adopting the shared agent profile makes profile writes require a separately paired local operator grant.

## IDE adapter

Use a stable VS Code `WebviewViewProvider`/panel, typed host messages, read-only proposal virtual documents and `vscode.diff`. The host mediates all runtime communication and approval gestures; webview cannot call arbitrary VS Code commands or access credentials. Apply occurs in runtime, not via an alternative `WorkspaceEdit` engine. Refuse apply over dirty buffers; ask the user to save/discard and re-propose. The runtime still checks disk preimages and other IDE editors can cause conflicts.

In untrusted workspaces, general chat can remain available but project attachment/execution is disabled until explicit trust and runtime registration. Limit Phase 1 to local `file:` roots; show a clear unsupported-location state for remote/virtual roots. VS Code can place extension hosts on different machines, so never equate the extension host's localhost with a user's local project without a location check. [Webviews](https://code.visualstudio.com/api/extension-guides/webview), [Workspace Trust](https://code.visualstudio.com/api/extension-guides/workspace-trust), [remote extension hosts](https://code.visualstudio.com/api/advanced-topics/remote-extensions), [diff command](https://code.visualstudio.com/api/references/commands).

Cursor is a compatibility target with a smoke-test gate using the same stable API subset and VSIX. Its release/API/marketplace behavior is not certified by this audit. No Cursor-specific engine or dependency on built-in Copilot chat APIs is proposed.
