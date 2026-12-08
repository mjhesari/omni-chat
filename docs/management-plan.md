# Three-stage management integration

Requested on 2026-12-08. The user authorized planning and executing all three stages sequentially in this session; the previous per-plan approval pause does not require a new approval between these three stages.

1. **Real inventory and gateway state.** Verify 3.8.53 authorization and response shapes; add server-only management credentials, bounded reads, paginated inventory and allowlisted provider/model/combo DTOs. Real pages must show denied/unavailable states without Mock fallback. Keep public invocation IDs separate from database IDs.
2. **Real analytics, logs and recorded trace.** Read aggregate analytics separately from log pages. Translate only supported filters; declare missing coverage, unsupported date filtering and uncertain pagination rather than inventing totals. Fetch detail/payload/recorded trace only on explicit demand, with redaction and safe fields.
3. **Real management actions.** Implement documented combo create/update/delete, model alias and provider connection settings with server validation, explicit review/confirmation, no automatic retry, no credential import, and refresh after success. Preserve unknown combo configuration by sending partial updates, not a reconstructed replacement.

Each stage gets contract tests and a build/type/lint check before the next. Final browser tests cover success, denial, cancellation, pagination, writes, confirmation and no Mock fallback. Existing Mock mode remains independently testable.

## Access prerequisite

The existing inference credential has returned 200 for `/v1/models` and 403 for management routes. The pinned management guard requires `manage`/`admin` for API keys; scoped access tokens have separate read/write permissions. An inference key is not implicitly administrative. The operator was asked to grant `manage` in OmniRoute's API Keys dashboard or install a separate server-only `OMNIROUTE_MANAGEMENT_KEY`. No local CLI token files, session theft, header impersonation, disabled authentication or bypass is used.

## Progress

- Stage 1: implemented; contract checks, TypeScript, lint and production build passed.
- Stage 2: implemented; aggregate/page/filter/payload/trace contracts, TypeScript, lint and production build passed.
- Stage 3: implemented; mutation contracts, TypeScript, lint, build and desktop/mobile workflows passed. A temporary live combo completed create/update/delete with cleanup confirmed.
- Live management authorization: operator confirmed readiness; provider/model/combo/analytics/log GETs now return 200. Observed 104 connections, 58 management models and 16 combos. No scopes were changed by OmniDesk.

Final checks and remaining scope are recorded in [live management](live-management.md). All three stages were executed in order. No production deployment or credential/permission mutation was performed by OmniDesk.
