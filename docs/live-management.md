# Live management — three completed implementation stages

**Connection and language update:** configure the gateway directly at Settings → Connection; saved app settings override environment bootstrap values. Persian and English are supported. See [the current settings guide](settings-and-language.md), which supersedes environment-only configuration instructions below.


Implemented on 2026-12-08 for the reviewed/running OmniRoute **3.8.53**, following [the three-stage plan](management-plan.md). This guide supersedes earlier statements that management/report pages always use Mock data.

## The 403 and its resolution

The inference credential worked for public models/chat but originally received 403 on management routes. The release's [management scope constants](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/shared/constants/managementScopes.ts) accept `manage` or `admin`; the [guard](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/lib/api/requireManagementAuth.ts) rejects insufficient scopes. Inference authorization is not management authorization. Scoped `oma_` tokens use a separate read/write evaluation.

After the operator configured access and confirmed readiness, providers/models/combos/analytics/log GETs returned 200. OmniDesk did not change key scopes, disable authentication, read local CLI credentials or borrow dashboard cookies.

## Configuration

```dotenv
OMNIDESK_CHAT_MODE=gateway
OMNIDESK_MANAGEMENT_MODE=gateway
OMNIROUTE_BASE_URL=http://127.0.0.1:20128
OMNIROUTE_API_KEY=<inference-key>
OMNIROUTE_MANAGEMENT_KEY=<optional-separate-manage-key>
OMNIDESK_APP_ORIGIN=http://127.0.0.1:3011
```

The optional management key overrides the inference key only for management requests. If absent/empty, the configured inference key is used and still needs management scope. Credentials remain in the ignored owner-readable `.env.local` or server environment. No browser credential field/storage, URL token or arbitrary destination/header proxy is provided. Browser-saved Mock connection settings cannot redirect real requests.

Both modes default to Mock; unknown values fail configuration. Use `npm run dev -- --hostname 127.0.0.1 --port 3011`, or build and run `npm run start -- --hostname 127.0.0.1 --port 3011`. Open http://127.0.0.1:3011. Keep it bound to loopback: Host/Origin checks protect the local integration, but do not replace user authentication for public hosting.

## Stage 1: inventory and status

- `/gateway` displays actual recorded counts, without inferring provider health from them.
- Provider connections use bounded 100-row pages and the upstream total. Only ID, optional operator name, active/priority/test status and revision are projected. Credential/account payloads and email fallbacks are excluded.
- Models preserve `fullModel`, alias, availability and optional limits. Combo database IDs stay separate from exact public invocation names. Chat actions require an exact matching target from the public list.
- Structured combo model/ref/wildcard/unknown steps remain explicit. Membership never implies a recorded execution trace.
- Initial authorized reads observed **104 connections, 58 management models, 16 combos**. Counts can change.
- `/settings/connection` checks actual inventory access and explains server configuration instead of offering Mock destination changes.

Sources: pinned [providers](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/providers/route.ts), [models](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/models/route.ts), [combos](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/combos/route.ts). Contracts, TypeScript, lint and build passed before stage 2.

## Stage 2: aggregates, log windows, payload and trace

Analytics uses `range`, `startDate`, `endDate` from the actual handler; presets map to `1d/7d/30d`. Custom UTC windows are validated and bounded. Summary, daily rows and model/provider breakdowns come from aggregate data, never a page of logs. The model breakdown is limited to 50 upstream rows. Retention/measurement coverage remains unknown; model/status filters are not falsely applied to this summary. The earlier `period=day` assumption is not used.

Logs use supported status/model/provider/correlation filters and offset/limit; searches are substring matches. This version merges DB pages with transient active/recent rows. OmniDesk excludes those transient rows, uses lookahead when possible, and reports unknown continuation when necessary. Global totals and complete history coverage are not invented. Time filtering is unavailable on this endpoint. DB log IDs are labeled as record IDs, not substituted for missing request IDs. Missing token totals remain missing; recorded zero remains zero.

Opening details shows safe metadata. Only explicit text reveal fetches the artifact. The BFF returns text messages/assistant content with credential-pattern and configured-key redaction; headers, account data, tool/media content, raw upstream errors and filesystem paths are excluded. Unsupported/missing text stays unavailable. Reopening resets reveal state.

Trace lookup requires an actual `combo-…` invocation ID and verifies the returned ID. It is independent of log rows unless an association is actually known; IDs are never guessed from members. Only recorded target/decision/reason fields are projected. The source trace store has a 30-minute TTL; missing/expired is distinct from empty decisions.

Sources: [analytics](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/usage/analytics/route.ts), [call logs](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/usage/call-logs/route.ts), [detail resolver](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/lib/usage/callLogDetailResolver.ts), [recorded trace](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/open-sse/services/combo/decisionTrace.ts). Contracts, TypeScript, lint and build passed before stage 3.

## Stage 3: reviewed mutations

Supported operations are combo create/update/delete, model alias changes, and existing provider connection name/active/priority settings. Combo creation supports 1–20 distinct eligible model IDs, ordered steps, and basic `priority`/`round-robin` strategies. Existing advanced strategies/configuration are preserved when omitted. Step replacement is explicit and intentionally replaces old per-step advanced settings. Full advanced configuration and OAuth/account/credential creation remain outside this editor.

Forms first show a review; no write occurs before confirmation. Delete also requires the exact typed combo name. The server reconstructs narrow bodies, rejects unknown/credential fields, validates target models and checks revision/confirmation against current records. Alias writes compare the previously read alias. Revision checks are preflight comparisons, not an atomic compare-and-set guarantee from the gateway.

The modal resists dismissal during a pending write and guards double submission. No mutation retries automatically. After ambiguous failure/disconnect, repeat submission is disabled until closing and refreshing inventory. Acknowledged success refreshes inventory and the chat picker. HTTP failures are safe error codes, never raw upstream diagnostic bodies. Fixed paths, size limits, deadlines and redirect rejection apply to the BFF.

Sources: [combo validation](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/shared/validation/schemas/combo.ts), [combo mutations](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/app/api/combos/%5Bid%5D/route.ts), [provider validation](https://github.com/cheaper-inference/OmniRoute/blob/v3.8.53/src/shared/validation/schemas/provider.ts).

## Validation

```sh
npm run check:adapters
npm run check:gateway
npm run check:management
npm run lint
npm run typecheck
npm run build
npm run test:management
npm run test:gateway
npm run test:ui
```

Management browser tests use a synthetic gateway on 20130 and production app on 3013 with separate synthetic credentials. They cover pagination beyond 100 connections, secrets, exact targets, denied access, aggregates versus pages, reveal/reset, recorded trace, reviewed CRUD, provider/alias writes, stale/failed writes, cross-origin rejection, accessibility and narrow widths. They do not mutate the real gateway. Run suites sequentially; each stops its own services. Existing chat/Mock suites explicitly select Mock management.

Live BFF reads returned 200 for catalog, `analytics?range=1d` and a 20-row persisted log window. One uniquely named temporary QA combo was created, its description updated, then deleted; the record endpoint confirmed it was gone. No existing combo/provider/model settings were edited and no inference was performed for this check. This exposed an over-broad redaction match inside an ordinary name; exact identifier preservation and boundary-aware display redaction were corrected and regression-tested. Cleanup succeeded.

Final validation:

| Check | Result |
| --- | --- |
| Build, TypeScript, ESLint | Passed |
| Mock adapter, chat transport, management contracts | Passed |
| Management desktop/mobile browser suite | 16 passed |
| Existing real chat browser suite | 18 passed |
| Original Mock/accessibility suite | 59 passed; 1 intentional duplicate viewport-matrix skip |
| Live reads and temporary combo CRUD | Passed; own temporary record removed |
| Actual-data browser checks | Seven real pages: zero axe violations, no browser runtime errors or horizontal page overflow |
| Secret scan | No configured credential in checked source/docs/tests/static client artifacts; local environment mode 0600 |
| Whitespace | git diff --check passed |

Total: **93 passing browser tests**, plus protocol/contract checks. Final desktop/mobile form layout was visually reviewed. The connected app remains on loopback port 3011; test-owned services are stopped after their suites.

Public deployment, full advanced configuration, OAuth creation, cross-tab synchronization and provably complete historical coverage are outside scope. Firefox/WebKit, physical devices and screen readers were not tested in this run.
