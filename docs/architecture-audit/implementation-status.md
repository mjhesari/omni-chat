# Implementation status

Status refers to the inspected working tree. **Implemented** means a concrete code path exists; **partial** means a supported subset with identified gaps; **missing** means no application implementation was found in inspected runtime scopes. **Proposed** refers only to the roadmap in this package, not an approved or implemented feature.

## Implemented

| Capability | Verified implementation/evidence |
| --- | --- |
| Web runtime and shell | Next App Router; root source directories; responsive sidebar/mobile dialogs; [layout](../../app/(workspace)/layout.tsx), [shell](../../components/layout/app-shell.tsx) |
| Live text chat | Public targets, exact invocation IDs, validated generation body, SSE normalization, cancellation and safe errors; [server](../../lib/server/omniroute.ts), [protocol](../../lib/integration/chat-protocol.ts) |
| Conversation management | Local drafts/history, rename, pin, archive/restore/delete, latest regeneration and edit-and-resend; [provider](../../features/chat/chat-provider.tsx) |
| Prompt library | Local create/edit/delete/search/categories/copy and new unsent draft; [prompts](../../features/prompts/prompts-page.tsx) |
| Catalog UX | Live inventory cards/details, filters, model favorites/comparison and exact-target chat actions; [live catalog](../../features/management/live-catalog-page.tsx) |
| Narrow management writes | Reviewed combo create/update/delete, aliases, existing connection name/priority/active changes; [actions](../../lib/server/management-actions.ts), [editor](../../features/management/management-editor.tsx) |
| Usage/report reads | Aggregate analytics, daily/model/provider breakdowns, log windows, explicit text payload and trace reads; [reports](../../features/management/live-observability.tsx), [service](../../lib/server/management.ts) |
| Connection settings | In-app save/test, private file, revision checks, key masking/preservation and mode selection; [store](../../lib/server/connection-settings.ts), [form](../../features/management/live-connection.tsx) |
| Mock prototype | Explicit fixture adapters, local combos and authored preview scenarios; [composition](../../lib/adapters/index.ts), [prototype port](../../lib/adapters/prototype.ts) |
| Verification infrastructure | Deterministic contract checks, Playwright desktop/mobile suites, axe and overflow checks; [scripts](../../scripts), [tests](../../tests) |

## Partial implementations

| Area | Supported subset and remaining gap |
| --- | --- |
| English localization | Language selection, cookie, direction, dictionary and locale formatting exist. Some live editor title/review/error strings are rendered without complete translation; route metadata remains Persian; source-string fallback can expose untranslated text. User-authored/sample prompt content is preserved rather than translated. [i18n](../../lib/i18n/index.tsx), [editor](../../features/management/management-editor.tsx), [root metadata](../../app/layout.tsx) |
| Capabilities/preferences | Display metadata does not prove successful generation. The capability settings panel uses chat targets but retains Mock wording. The Mock model page reads `showModelCapabilities`, while live card capability rendering does not consult that preference. [settings](../../features/settings/preferences-page.tsx), [Mock models](../../features/catalog/models-page.tsx), [live catalog](../../features/management/live-catalog-page.tsx) |
| Combo editing | Basic strategies and 1–20 model members; omitted advanced fields preserved by omission from writes. Full advanced config/nested-reference editing is absent; explicit member replacement replaces advanced per-step settings. [action validator](../../lib/server/management-actions.ts) |
| Provider management | Existing connection metadata only; no provider-account creation, OAuth flow or upstream provider credential editor. [actions](../../lib/server/management-actions.ts) |
| Logs/analytics | Safe projected data; global log totals and measurement coverage unknown. Log date filtering is absent; pagination can have unknown continuation after excluding transient rows. [management reads](../../lib/server/management.ts) |
| Trace visibility | Explicit recorded combo invocation ID lookup, not an automatically correlated execution graph. It does not prove local agent execution. [trace reader](../../lib/server/management.ts), [trace UI](../../features/management/live-observability.tsx) |
| Persistence | Versioned local snapshots and failure recovery; no durable server history/sync, general migrations, cross-tab reconciliation or destination-specific real history. [storage](../../features/chat/use-workspace-storage.ts) |
| Attachment UI | Mock file name/size metadata only; live upload/content ingestion absent. [composer](../../features/chat/composer.tsx) |
| Authorization | Local Host/Origin guards and upstream keys; no user authentication, tenant isolation or execution permissions. [guard](../../lib/server/omniroute.ts) |

## Missing application capabilities

- Tool definitions, tool-result message types and multi-turn tool execution. The stream parser actively rejects function/tool-call deltas.
- Agent planning/execution loop, persisted runs/steps, background scheduling, pause/resume/recovery, delegation or MCP integration.
- Native desktop runtime, IPC, workspace file browser/editor, arbitrary filesystem access, terminal/PTY or command execution.
- Application database, relational tables/migrations, server-side conversation sessions, cloud sync or history export/import.
- Repository context retrieval, embeddings/vector search, RAG, token-aware context compaction and project indexing.
- Real image/audio/file generation or ingestion, autonomous browser execution and model-driven external actions.
- Public multi-user authentication/authorization, OS credential vault, app-level rate limiting and immutable local action audit trail.

Evidence scope: [package manifest](../../package.json), [app API tree](../../app/api), [server modules](../../lib/server), [domain types](../../lib/types), [tool rejection](../../lib/integration/chat-protocol.ts). Development skills and check/test processes are not runtime product capabilities.

## Technical debt and known limitations

1. **Parallel legacy/live architecture.** `createWorkspaceAdapters()` is Mock-only, but live management/connection adapters exist separately. Comments describing it as the only remote composition root or management as always Mock are stale. Legacy `GatewayProvider` and the unrouted old connection form remain mounted/present. See [adapter composition](../../lib/adapters/index.ts), [workspace layout](../../app/(workspace)/layout.tsx), [old form](../../features/gateway/connection-page.tsx).
2. **One global connection versus browser-only histories.** Settings affect the server, but real history/favorites are not keyed to destination/account. Other open tabs are not explicitly refreshed on save. Continuing an old chat after changing gateway can send previous context to the new destination. See [settings](../../lib/server/connection-settings.ts), [workspace namespace](../../features/chat/use-workspace-storage.ts).
3. **Unequal storage/send limits.** Stored conversations permit 2,000 messages, generation accepts 200. Writers can create snapshots exceeding reader/count/raw-size limits because workspace writes do not fully revalidate. No compaction or quota policy reconciles this. See [storage validation](../../lib/adapters/local-workspace.ts), [chat validation](../../lib/server/omniroute.ts).
4. **Snapshot concurrency.** Upstream revision/alias checks are read-then-write, not atomic. File replacement is atomic, but there is no interprocess lock or distributed settings consistency. See [actions](../../lib/server/management-actions.ts), [config save](../../lib/server/connection-settings.ts).
5. **Configuration recovery.** Invalid saved settings can throw in the workspace layout before the connection form renders. No separate repair flow exists. See [layout](../../app/(workspace)/layout.tsx).
6. **Scaling and contract maintenance.** Catalog pages independently fetch combined inventories; synchronous settings reads happen repeatedly. Several browser adapters cast response shapes rather than fully validating them. API contracts are handwritten; no generated OpenAPI contract exists for the BFF. See [catalog hook](../../features/management/use-management-catalog.ts), [management adapter](../../lib/adapters/management.ts), [connection adapter](../../lib/adapters/connection.ts).
7. **Local deployment constraints.** Plaintext secrets, process-wide settings, no user identity or job durability constrain public/multi-instance use. See [security](security.md).

These are source-backed limitations and review findings, not changes performed by this extraction. Proposed improvements are in [coding-agent readiness](coding-agent-readiness.md).

## Validation status for this extraction

The four deterministic checks (`check:adapters`, `check:gateway`, `check:management`, `check:settings`) were freshly run and passed. They cover adapter boundaries, framing/cancellation, exact IDs and body allowlists, origin guards, safe errors/projections, management actions/conflicts and private settings behavior. Browser/build results in earlier guides are historical and were not rerun for this documentation-only task. Presence of browser test definitions is not a claim of a fresh browser pass.
