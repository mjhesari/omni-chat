# Security boundaries

## Authentication and authorization

OmniDesk has no user authentication, login session, tenant model or per-user roles. The BFF assumes a trusted local operator. `authorizeLocal()` restricts Host to a loopback app origin, validates any supplied Origin and Fetch Metadata, and requires an exact Origin on writes. A deployment can pin the origin through `OMNIDESK_APP_ORIGIN`; without it the incoming loopback Host defines the allowed origin.

This protects a local browser integration from ordinary cross-origin requests. It is not authentication against another local process, which can construct matching headers. Public/multi-user exposure requires a separate authenticated authorization design. Binding the server to loopback is an operational requirement, not enforced by every possible invocation of the npm scripts.

Gateway authorization uses a server-managed Bearer key. Management uses its separate key when present, otherwise the inference key. OmniRoute enforces actual key permissions; the UI explains `manage/admin`, but OmniDesk does not decode or manage upstream scopes. Its server additionally restricts request methods, paths and write fields. Review confirmations are equality checks, not signed capabilities or user identity.

Sources: [local guard/transport](../../lib/server/omniroute.ts), [management transport](../../lib/server/management.ts), [action validation](../../lib/server/management-actions.ts).

## Secret handling

- Private configuration modules import `server-only`. Saved keys are plaintext in a server-side JSON file, not browser persistent storage or `NEXT_PUBLIC_*` variables.
- New private directories request `0700`; writes use a `0600` temporary file, atomic rename and final `0600`. Existing parent permissions are not repaired by recursive mkdir.
- `.omnidesk/` and environment files are Git-ignored. Next tracing explicitly excludes the default private directory; a custom configuration location requires equivalent deployment care.
- `GET /api/connection` and save responses return key-presence flags, never key values. Password fields clear after save and are not repopulated. A freshly entered key necessarily exists temporarily in the form/browser request until submitted or discarded.
- Blank fields retain keys only for the same destination. Changing origin does not carry old keys; the new destination requires a chat key. Optional management-key removal is explicit.
- Saved settings override environment bootstrap. This extraction did not inspect or include environment or saved configuration contents.

Sources: [configuration store](../../lib/server/connection-settings.ts), [connection route](../../app/api/connection/route.ts), [form](../../features/management/live-connection.tsx), [.gitignore](../../.gitignore), [Next config](../../next.config.ts).

## Request and response boundaries

| Control | Implemented behavior |
| --- | --- |
| Input projection | Rebuild supported chat body; strict allowlists for connection and management writes |
| Resource paths | Fixed application-owned upstream paths; path IDs validated/encoded; no generic proxy |
| Resource bounds | Bounded JSON readers, deadlines, message/output limits and paginated inventory cap |
| Upstream redirects | Rejected by fetch; not followed with credentials |
| Response projection | Inventory includes selected metadata only; upstream credential/account payloads are omitted |
| Error handling | Fixed error codes/messages; raw upstream errors/stacks/headers are not forwarded |
| Payload reveal | Explicit user action; only selected textual content returned; configured-key and known credential-pattern redaction; 64,000-character text bound |
| Rendering | React text escaping; Markdown raw HTML skipped; outbound links use `noopener noreferrer`; code blocks are display-only |

Sources: [chat service](../../lib/server/omniroute.ts), [management reads/redaction](../../lib/server/management.ts), [mappers](../../lib/integration/management-mapping.ts), [Markdown](../../features/chat/message-content.tsx).

## Material limitations for reviewers

1. **Browser chat data is plaintext and origin-scoped.** It has no application-level encryption, account isolation, retention service or backup. Same-origin scripts can access it. Redaction of revealed upstream log text does not sanitize arbitrary user conversation contents.
2. **Real histories are not partitioned by gateway.** The fixed live localStorage namespace persists across destination/key changes. Continuing an old conversation can transmit prior text to a newly configured destination. Connection revision remounting is not destination-level data isolation.
3. **Destination validation is URL-shape validation, not an egress sandbox.** A trusted local operator can configure remote or private HTTP(S) origins; there is no destination allowlist, DNS/IP policy or certificate pinning. HTTP is accepted, so transport encryption is not guaranteed for nonlocal deployments. Only a pinned app-origin self-target is explicitly rejected.
4. **Concurrent configuration has no interprocess transaction.** Revision prechecks and atomic file replacement prevent partial-file writes, but do not coordinate multiple instances/processes. Upstream mutations similarly use read-then-write comparisons without atomic compare-and-set or idempotency keys.
5. **Malformed private config can impair repair.** The workspace layout reads it before rendering pages, including the settings route. There is no separate recovery endpoint/UI that bypasses invalid config.
6. **No execution security layer exists.** There is no tool executor today. Future filesystem/shell abilities cannot rely on this local guard as a command sandbox or approval engine.
7. **Defense-in-depth is limited.** No app-defined CSP, application rate limiter, per-user quota or immutable action audit log was found in inspected configuration/handlers. Known-pattern redaction is best effort, not universal secret detection. TypeScript response casts in browser adapters are not comprehensive response validation.

These are observations from source and architectural implications, not exploit-test results. No live gateway, credential or user data was accessed during this documentation extraction.

## Security evidence

Fresh deterministic checks exercised local-origin rejection, safe response/error projection, configured-key handling, unsupported tool calls, bounded transport and reviewed mutation validation. They use synthetic credentials/intercepted fetch and a temporary private configuration path. They do not prove production deployment isolation, upstream scope policy or the absence of every vulnerability.

Sources: [gateway checks](../../scripts/check-gateway.mjs), [management checks](../../scripts/check-management.mjs), [settings checks](../../scripts/check-settings.mjs), [API details](api-reference.md).
