# OmniDesk

A personal OmniRoute workspace built with Next.js App Router, TypeScript, Tailwind CSS, Lucide, and a locally served Vazirmatn variable font. Source folders live at the repository root; there is no `src/` directory.

**Current implementation, through M7:** [مستند جامع فارسیِ امکانات پیاده‌شده، معماری، اجرا و محدودیت‌ها](docs/current-implementation.fa.md). This current-state guide supersedes earlier milestone status statements below; historical reports retain their original verification scope.

## Run locally

```sh
npm ci
npm run dev
```

Open `/settings/connection`, enter the OmniRoute address and API key, test and save. No env file is required. Saved connection settings apply immediately and remain private on the server. Existing env credentials can bootstrap the form and are superseded after saving. The current local preview is http://127.0.0.1:3011/chat.

Persian RTL and English LTR are available under **Settings → General → Interface language**. Save preferences to apply the choice. Live models, combos and providers use the original polished catalog cards, with details, favorites and comparison.

See [connection and language settings](docs/settings-and-language.md), [live chat](docs/live-chat.md), [live management](docs/live-management.md) and [the management plan](docs/management-plan.md).

The `/projects` page pairs with a separately launched Local Agent whose default capabilities are read/proposal-only. It supports one selected workspace, preview/search, deterministic inspection and M2 model-driven questions through OmniRoute. Model tasks use verified tools, bounded context and explicit egress consent; M5 adds explicitly confirmed isolated Node/npm test/build profiles, disabled without native Docker/image configuration. See [M5 scope and setup](docs/phase-1-architecture/m5-report.md). M4 adds opted-in proposals and individually reviewed file changes, defaulting to apply-disabled. See [M4 scope and limits](docs/phase-1-architecture/m4-report.md). See [Local Agent setup and boundaries](docs/local-agent.md) and [M2 evidence](docs/phase-1-architecture/m2-report.md). M3 adds the [IDE adapter source preview](packages/ide-extension/README.md), shared task discovery/control and saved context references; editor/VSIX execution is still unverified. See the [M3 report](docs/phase-1-architecture/m3-report.md).

## Validation

```sh
npm run lint
npm run typecheck
npm run build
npm run check:adapters
npm run check:gateway
npm run check:management
npm run check:settings
```

For the reproducible browser/accessibility suite, install Chromium once, build, then run:

```sh
npx playwright install chromium
npm run build
npm run test:ui
npm run test:gateway
npm run test:management
npm run test:settings
```

The Mock suite starts/stops its production server on `127.0.0.1:3010`. The real-transport suite uses app port 3012 and a synthetic gateway on 20129. Both use isolated browser storage and need no real OmniRoute key. See the [QA report](docs/qa-report.md) and [live chat validation](docs/live-chat.md). Generated Mock HTML results can be opened with `npx playwright show-report`.

## Current scope: real chat and management plus the preserved Mock prototype

Live behavior and supported write limits are described in [live management](docs/live-management.md). The sample features below remain available in Mock mode; real mode uses separate authorized adapters and never falls back to samples.

- Persian RTL and English LTR interfaces with the desktop sidebar on the left.
- Dark theme tokens, typography, application layout, and an interactive mock chat.
- Desktop sidebar collapse, collapsed navigation tooltips, and mobile drawer.
- Native modal dialogs with Escape dismissal, focus containment and restoration.
- Active route navigation, skip link, reduced-motion support, and a 404 page.
- Future features are clearly marked “coming soon” and have no active links.
- Searchable model/combo picker with provider groups, favorites, keyboard navigation, loading, no-match, and error states.
- Browser-local conversations, sample code conversation, prompt starters, and per-conversation drafts/parameters.
- Abortable streaming, stop, edit-and-resend, regenerate, request errors with retry, and empty responses.
- Safe Markdown/GFM rendering, syntax highlighting, message/code copy with feedback.
- Mock attachment metadata with removal, count/size limits, and no file-content reads or uploads.
- Conversation details drawer, parameter validation, and a one-shot normal/error/empty response simulator.
- `/chats`: search titles/message text/drafts, pin/unpin, rename, archive/restore, delete, last activity, and empty states.
- `/prompts`: create/edit/delete templates, search, category filters, copy, and use in a new unsent chat draft.
- Archive/delete confirmations, controlled forms, inline validation, keyboard dismissal, and focus restoration.
- Versioned local storage with validated reads, interrupted-stream recovery, and visible storage failure states.
- `/gateway`: mock connection status, scenario testing/cancellation, provider summaries/details, model/combo counts, sample activity, loading, unavailable, empty and error states.
- `/settings/connection`: controlled name/base URL form, inline validation, save/cancel, a disabled masked placeholder API-key field, and saved-configuration-only tests.
- Shared Gateway state across the overview, connection page and sidebar; every simulated connected/failed state explicitly carries a Mock label.
- `/gateway/providers`: read-only provider cards, name/ID search, status filter, related models, details, metadata and sample errors.
- `/gateway/models`: independent model list, combined provider/capability/status/favorite filters, model details, copy ID, and start a new chat with an available target.
- Model favorites are shared with the chat picker and persisted separately; comparison supports 2–4 models and displays unknown data explicitly.
- Catalog loading/error/empty simulations, retry, cancellable obsolete loads, generic provider/model fallbacks, and responsive details/comparison dialogs.
- `/gateway/combos`: separate combo cards, name/member/provider search, strategy/status filters, member ordering, details and missing-metadata states.
- Explicitly marked local Prototype create/edit forms with validation, save/cancel, storage fallback and shared chat-picker state.
- Educational route/fallback previews with primary/fallback scenarios, cancellation and no real request traces.
- `/analytics`: working time/status/target/provider/request-ID filters, request/token/latency/error KPIs, three charts with exact value tables, model/combo and provider breakdowns, and latest request details.
- `/logs`: the same mock records and combined filters, 10/20/50-row pagination, metadata/error/trace details, request-ID copy, and payload reveal/hide controls (hidden by default on every open).
- Independent loading, error, successfully loaded empty report, no matching records, and data-unavailable scenarios; abortable reloads prevent obsolete results.
- `/settings`: workspace name, supported language, default model/combo, global defaults for new conversations, validation and save/cancel.
- `/settings/appearance`: supported dark theme, effective standard/large text and reduced motion, with preview before saving.
- `/settings/capabilities`: card capability-label visibility, the mock attachment-control toggle, and a read-only inventory of declared sample capabilities.
- Shared preference drafts survive client-side navigation. Reset requires confirmation and changes the draft until saved. Connection drafts/save/cancel are independent of other preferences.
- A typed adapter composition root and a separate Prototype boundary; UI modules no longer import Mock implementations or perform network I/O directly.
- Version-specific endpoint evidence and a capability map for installed/running OmniRoute 3.8.53. Its own served OpenAPI matches the installed specification; an authenticated model-list GET succeeded, while management GETs returned 403 with the supplied credential.
- A safe error taxonomy, server-configured real text chat and proposed aggregate-usage/paginated-log contracts. Management, analytics and log wiring remain inactive.
- Reproducible Chromium desktop/mobile workflow and axe accessibility tests, including all routes, core dialogs, keyboard behavior, error/empty states and both supported text sizes.
- Corrected visible/accessibility names, no-result picker semantics, populated-chat/message headings, keyboard-reachable code/tables, hover/loading contrast and focus visibility below sticky Settings actions.

See [the integration readiness report](docs/omniroute-integration.md) for historical endpoint/authentication evidence and [the live chat guide](docs/live-chat.md) for the current implementation. The supplied key now resides only in the ignored server environment, outside source, browser props and local storage.

In **Mock mode**, targets, sample messages and responses are explicitly labeled; responses are canned text. Generation parameters are stored locally but do not alter that canned output. Combo strategy is sample metadata; no routing/fallback executes in the Mock adapter. Real mode uses its separate empty workspace and actual gateway picker/stream. Real usage and latency remain unavailable in both modes; observability pages show a separate, clearly labeled sample dataset.

The local workspace uses `omnidesk.workspace.v1` in Mock mode and `omnidesk.gateway-workspace.v1` in real mode; there is no account or cloud synchronization. Real sends transmit the current conversation's text and parameters to OmniRoute, which has its own processing/logging policies. Local writes are debounced by 300 ms and flushed on page hide. Streams interrupted by reload are restored as stopped. Concurrent-tab synchronization is not implemented; use one active workspace tab.

Storage read failures (including invalid or incompatible JSON) preserve the old value and use temporary in-memory state with a visible notice. Write failures keep the UI usable and offer a save retry. Clearing site data clears the workspace. Sample fixtures are seeded only for a fresh workspace, so deleted samples do not return on reload.

Switching conversations or starting a new one stops an active stream and preserves its partial output. Editing an earlier user turn replaces subsequent turns; the edit form explains this. Retry/regenerate controls operate only on the latest assistant turn, preserving earlier history. A custom conversation name survives later sends and edits. Archived chats are hidden from the sidebar and can be restored from history. Archiving/deleting the active chat selects another available chat or creates a blank one.

Using a prompt always creates a new unsent draft and preserves existing drafts. Prompt deletions do not delete conversations already started with that text. In real mode, explicitly sending the draft transmits its text to OmniRoute. Files are not uploaded and the inference credential stays on the server.

## Mock Analytics and Request Logs

`lib/adapters/mock/observability.ts` implements the internal `ObservabilityAdapter` without network calls. Both routes read the same 150 authored records, independently of connection tests, conversations, local combo prototypes and Route Preview. Neither chat nor previews create log entries. Leaving a route resets its filters, pagination, scenario and selected record; nothing in observability is persisted.

The sample clock is fixed at **2026-12-07 17:00 UTC**, with 30 days of coverage starting **2026-11-07 17:00 UTC**. The UI shows these boundaries. The 24-hour, 7-day and 30-day filters are relative to this sample clock, not the computer clock. Custom dates use Gregorian UTC calendar days, include the end day, validate order/coverage, and clip the first/last day to the available coverage. Charts use 4-hour buckets for windows of at most a day, otherwise 24-hour buckets beginning at the selected window start. Only the last bucket includes its upper boundary. Keyboard-accessible exact-value tables include both boundaries and coverage counts.

All filters combine before aggregation and pagination. Request counts include every selected status. Token totals sum only **explicitly provided total tokens**; missing/partial token records are excluded and coverage is shown. Input-only usage never implies a total. Average/median latency use only recorded latency, including recorded zero. Error rate is `errors / (success + error)`; cancelled/unknown statuses are excluded and the denominator is displayed. Missing values are distinct from zero. An empty chart bucket has zero requests/tokens and an unavailable error rate, since its denominator is empty. Breakdowns count the logged target/provider only; missing fields form an explicit unavailable group.

Details render only recorded metadata/errors/trace. The Balanced sample `mock-req-0003` contains an explicitly authored fallback trace; other records do not inherit routes from combo membership. Internal row keys never replace absent request IDs. Prompt/response text is mounted only after reveal, rendered as plain text, and reset to hidden when closing/reopening a drawer. This UI control is not an authorization or encryption boundary: these fixtures ship in the client bundle. A real integration needs server-side access controls and a verified log contract in Plan 9.

## Local Settings and Preferences

The sidebar Settings link opens `/settings`; tabs lead to appearance, capabilities and the existing connection form. Persian RTL and the dark theme are the supported choices in this version, as specified by the product document. They are shown as read-only instead of offering an inactive language or light-theme switch. Standard/large text changes the root text size (16/18px); reduced motion disables animations/transitions and smooth chat scrolling. The operating system's reduced-motion preference is also respected.

Applied preferences are stored under `omnidesk.preferences.v1`. Reads validate the version, enums, booleans and nested generation parameters; writes whitelist supported fields. The system-prompt default is ordinary browser-local text, not a secret store. API keys remain disabled masked placeholders in the connection form; no actual credential is accepted or persisted. Unreadable preferences preserve the old value and allow session-only changes; quota failures keep the applied settings usable and offer a retry.

All preference sections share one in-memory draft. Switching routes retains it; save validates and applies the whole draft, cancel restores the applied values. Unapplied changes do not change the sidebar, appearance, composer or conversation defaults. Reload/closing the tab discards drafts and invokes the browser's unsaved-change guard when supported. Connection drafts are retained separately and saved/cancelled independently. Reset confirmation replaces only the preference draft; applying it still requires Save and never clears conversations, prompts, favorites, combos or connection settings.

New conversations take a copy of the saved generation defaults and the available saved default target. A missing/unavailable target falls back to Sonnet Demo; auto selection also uses Sonnet Demo. An unavailable saved target must be corrected or changed to auto before saving other preference edits. Explicit model/combo actions choose that target and still copy the generation defaults. Prompt-library actions use the saved defaults. Existing conversations, parameters, selected targets, drafts and active streams are preserved. A fresh browser workspace also uses its saved defaults; loaded conversations retain their own parameters. Reusing an empty conversation is allowed only when its target and parameters match the saved defaults.

The capability-label switch affects model **cards**; details, comparison and filtering remain available. The attachment switch hides only the mock add-attachment control and prevents new selections; existing metadata chips remain removable. These display preferences never declare real tool/image/audio/file support or change model capabilities. No new dependencies or real Gateway calls were introduced.

## Mock Providers and Models

`lib/adapters/mock/catalog.ts` loads the read-only catalog without network calls. Model identities/statuses/capabilities derive from the existing chat fixtures. Context-window values and extra provider/model metadata are illustrative Mock data, not specifications of actual vendor models. Generic records omit display names and metadata to exercise ID fallbacks and unknown states. Providers cannot be added, edited or removed; no management API is assumed.

Search and provider, capability, availability and favorite filters combine. Provider cards and details can open `/gateway/models?provider=<id>` with an initial provider filter. Independent models are separate from combos. Details include exact IDs, copy feedback, available metadata, and explicit unknown values. Selecting an available model starts a fresh chat and preserves existing conversation drafts; this action is disabled while another response is streaming.

Favorites live under `omnidesk.model-favorites.v1` and immediately update the chat picker's favorites group. Empty favorites remain empty after reload. Invalid storage is preserved with session-only fallback; failed writes show a retry action. The existing conversation and Gateway settings schemas are unchanged.

Comparison selections stay local to the Models page, support up to four models, and survive filtering. Reloading the catalog or leaving the page resets them. The comparison contains only IDs, provider, availability, context window, declared capabilities and metadata; it never ranks quality, price or speed, and missing capabilities are not treated as proof of non-support.

## Mock Combos workspace

Combo records in `lib/adapters/mock/combo-data.ts` are separate from independent models and feed the chat target list. The four baseline examples cover available fallback, available with unknown strategy, unavailable, and missing metadata. Absent strategy/member data remains unknown; no members or routing strategy are inferred from the name. The Gateway Overview counts baseline mock combos only, excluding local prototypes.

Create/edit controls are explicitly **Prototype · Mock** and never call management endpoints. They save local overrides under `omnidesk.combo-prototypes.v1`, leaving conversation, favorite and connection-setting schemas unchanged. Editing a sample preserves its ID and creates a local override; new records use `local/combo/<uuid>` IDs. Names must be unique, and the UI prototype accepts 1–6 distinct known mock members. Its “available” mode requires available mock members; these are prototype form constraints, not claims about OmniRoute validation. Member order is controlled and editable. Prototype capabilities remain unknown instead of inheriting stale capabilities from an edited example.

Prototypes appear in the combo group of the chat picker and can start a new canned-response chat without overwriting the previous draft. Edits and creation are disabled while a response is streaming. Local records survive reload; malformed storage is preserved with a temporary fallback, and write failures offer retry. Demo empty/error catalog states do not delete stored prototypes. User-authored combo names are escaped before being included in canned Markdown responses.

Route previews are isolated educational examples from `lib/adapters/mock/combo-preview.ts`, not gateway log events. They author a primary success or first-member failure/second-member success example for a declared sample strategy. Missing/unsupported strategy or unavailable/unresolved members disable previews. Priority and round-robin examples only show an authored first-member choice; no real rotation, routing, timing, token accounting or fallback execution exists. Preview results are abortable, discarded on close/cancel and never saved as request traces. Chat itself never executes the depicted routing.

## Mock Gateway and connection settings

The sample Gateway overview still uses explicit Mock fixtures and never calls upstream. The Connection route is now the real server settings form in both modes; see [connection and language settings](docs/settings-and-language.md). The earlier disabled sample-key form and browser-only destination store are historical prototype components and are no longer routed.

## Structure

```text
app/                     Root layout, styles, metadata, routes
  (workspace)/           Shared workspace shell
    chat/                Interactive mock chat route
    chats/               Conversation management
    prompts/             Prompt Library
    analytics/           Mock usage KPIs, charts and breakdowns
    logs/                Mock request table, filters and pagination
    gateway/             Mock Gateway Overview
      providers/         Read-only provider catalog
      models/            Model catalog, filters, favorites and comparison
      combos/            Combo cards, details, local prototype editor
    settings/            Workspace name and new-conversation defaults
      appearance/        Text size, reduced motion, supported theme
      capabilities/      UI visibility and read-only mock capabilities
      connection/        Server-side connection settings form
components/layout/       Application shell and navigation
components/ui/           Shared modal, copy button, and status badge
features/chat/           Chat state, composer, picker, messages, details, styles
features/conversations/  History, filters, rename/archive/delete confirmations
features/prompts/        Prompt cards, filters, editor and delete confirmation
features/workspace/      Shared collection-page styling
features/gateway/        Shared Gateway state, overview, connection form, test controls
features/catalog/        Catalog loading, lists, filters, details, comparison
features/combos/         Local combo state/editor, member lists, educational route preview
features/observability/  Analytics/log views, shared filters, details and loading states
features/settings/       Shared preferences, controlled forms and settings navigation
lib/adapters/mock/       Typed fixtures and abortable mock stream
lib/adapters/index.ts    Typed service composition; feature-specific chat activation
lib/adapters/gateway-chat.ts  Same-origin real chat client transport
lib/server/omniroute.ts  Server-only configuration, validation and upstream transport
app/api/chat/           Local model-list and normalized streaming BFF
lib/adapters/prototype.ts  Separate sample seeds and educational route preview port
lib/adapters/errors.ts   Fixed UI-safe adapter error messages
lib/adapters/local-workspace.ts  Validated browser storage boundary
lib/adapters/local-gateway.ts    Non-secret connection preferences only
lib/adapters/local-model-favorites.ts  Model favorite IDs only
lib/adapters/local-combos.ts  Validated local combo overrides only
lib/adapters/local-preferences.ts  Validated, whitelisted local UI preferences
lib/adapters/            UI data boundary and unconfigured gateway state
lib/types/               Internal domain types
lib/navigation.ts        Available and planned navigation
lib/observability-utils.ts  Time windows, filtering, aggregation, buckets and breakdowns
lib/preferences.ts       Default preferences and draft validation
lib/generation.ts        Shared generation parameter defaults/validation
lib/types/adapters.ts    Application ports with separate demo controls
lib/types/gateway-read.ts  Proposed complete-usage and paginated-request contracts
lib/integration/         Version-pinned evidence and feature capability map
docs/omniroute-integration.md  Source/runtime verification and activation contract
scripts/check-adapters.mjs  Import/network boundary and contract acceptance checks
playwright.config.ts     Isolated production browser-test server and two projects
tests/e2e/               Route/dialog accessibility, workflows and responsive tests
docs/qa-report.md        Plan 10 results, fixes, performance notes and remaining work
```

## Manual acceptance checks

- Desktop: collapse and expand the sidebar; inspect the active chat item and tooltips.
- Mobile (below 768px): open the drawer, dismiss with Escape, backdrop, close button, or chat link; check focus returns to the trigger.
- Open the help dialog from the header and sidebar; verify focus stays inside until dismissal.
- Tab from the start of the page to reveal the skip link and reach the main content.
- Check 320px, 768px, and 1440px widths for horizontal overflow and usable navigation.
- Confirm the gateway says “unchecked” and planned features are not active links.
- Pick a starter; verify it fills the composer. Enter sends; Shift+Enter adds a newline. Empty sends are disabled.
- Open the model picker; search by provider/name, inspect no-match and unavailable/unknown options, and select a combo with the keyboard.
- Send a code prompt; inspect Markdown, highlighting, and message/code copy feedback.
- Stop before and during streaming, regenerate, and edit a user message. Confirm no stale chunks appear after stopping or changing conversations.
- Open conversation details; validate parameters, cancel changes, and simulate a one-shot error/empty response. Retry/regenerate should then succeed normally.
- Attach and remove sample files; verify the three-file and 10 MiB limits and the explicit metadata-only notice.
- Check composer visibility, horizontal overflow, model picker, and details drawer at mobile widths.
- `/chats`: search by title/content, pin/unpin, rename with validation, cancel/confirm archive and delete, restore, and check reload persistence.
- Delete/archive the active chat while a response is streaming; verify a valid replacement chat and no stale stream updates.
- `/prompts`: create/edit/cancel/delete, filter categories, search, and copy exact template text.
- Use a prompt from the library; verify a new unsent draft, preserved previous draft, and correct navigation.
- Reload after deleting samples/all templates; verify deleted fixtures do not reappear and empty states work.
- Check corrupted storage and quota failures; verify visible fallback, preservation of unreadable old data, and save retry where available.
- `/settings/connection`: validate empty/invalid URLs and credential/query/fragment rejection, save/cancel, reload persistence and disabled API-key placeholder.
- Test all four Gateway scenarios; verify loading, cancel, retry, provider details, sidebar synchronization and no stale data after failed tests or changed settings.
- Confirm simulated connection results reset on reload; unknown, no-data and actual-data-unavailable states remain distinct.
- Check Gateway pages at 320/390/768/1024/1440px, mobile navigation dismissal and no horizontal overflow.
- Inspect browser requests during every scenario: only local app assets/navigation should load; the configured base URL must never be contacted.
- `/gateway/providers`: search/filter, inspect ready/degraded/unavailable/unknown records, copy IDs, view metadata/errors and open the related model filter.
- `/gateway/models`: combine every filter, check no-match states, inspect generic models with missing metadata, and verify unavailable/unknown chat actions are disabled.
- Add/remove model favorites, inspect the chat picker, reload and verify persistence; exercise corrupt/quota storage fallback and retry.
- Select 2–4 models, verify the fifth is disabled, compare known/unknown fields, clear selections and check focus containment/Escape.
- Start a model chat and verify the prior draft remains intact; verify the action is disabled during streaming.
- Check both catalog pages at 320/390/768/1024/1440px, details drawers, horizontal comparison scrolling and absence of blank document overflow.
- `/gateway/combos`: search by name/member/provider, combine status/strategy filters and inspect missing strategy/members/metadata without an invented route.
- Create/edit/cancel a Prototype; validate duplicate names, required members and unavailable-member guards, reorder members and verify reload persistence.
- Run primary/fallback educational previews, cancel and close during loading; verify stale steps do not appear after reopening.
- Select a local combo in chat; verify the combo discriminator, member/strategy context, preserved old draft and disabled editing during streaming.
- Verify corrupt/quota storage fallback and retry, plus loading/error/empty catalog scenarios without deleting prototypes.
- Check combo cards, drawer and editor at 320–1440px; inspect network requests to verify no real routing or management calls.
- `/analytics`: combine 24h/7d/30d/custom time windows with status, model/combo, provider and request-ID filters; verify KPIs, charts, exact-value tables, breakdowns and latest requests use the same rows.
- Validate custom reversed, empty and outside-coverage dates; verify inclusive end days and clipping to the sample clock/coverage.
- `/logs`: use 10/20/50 rows per page, traverse first/last pages, and filter while on later pages; verify pagination resets and every result matches all filters.
- Inspect unknown-ID, missing token total/latency, recorded zero, failed/cancelled and explicit fallback records; copy IDs and check missing fields are never inferred.
- Reveal/hide sample prompt/response, close/reopen and switch records; verify payload is always initially hidden, keyboard focus is contained/restored, and Escape/backdrop work.
- Simulate loading/error/empty/unavailable, change scenarios rapidly and navigate away during a load; verify no stale data or fabricated zero KPIs.
- Check analytics, log table scrolling, chart value tables, pagination and detail drawer at 320/390/768/1024/1440px; verify no body overflow or external/network mutation calls.
- Settings: validate blank/long workspace names, empty/invalid temperature/token values and unavailable targets; verify errors do not save or apply values.
- Change drafts across general/appearance/capabilities/connection and other routes; verify retention, independent connection save/cancel and no appearance/default changes before saving.
- Save name, text size, reduced motion and capability controls; verify visible effects, reload persistence and explicitly read-only dark/Persian choices.
- Start new chats from the toolbar, sidebar, prompts and explicit model/combo actions; verify copied defaults, explicit target choice, preservation of older drafts/parameters and no changes to an active stream.
- Seed preferences in a fresh workspace and with a removed/unavailable target; verify initial defaults, documented fallback and correction before save.
- Hide attachment controls with existing chips and remove a chip; hide model-card badges while keeping detail/comparison/filter data available.
- Cancel/confirm reset, inspect draft-only behavior, save and verify conversations and connection data are untouched; check focus containment, Escape and restoration.
- Exercise corrupted preferences and quota failures/retry; verify old unreadable data is preserved and session-only applied settings stay usable.
- Check standard/large text across settings, chat, catalog, analytics and logs at 320–1440px; verify no horizontal/body overflow or external/mutation network requests.
- Run `npm run check:adapters` and `npm run check:gateway`; verify UI calls only application ports, full management activation stays gated, and Mock/real cancellation and error boundaries remain intact.
- Check the versioned integration evidence against the installed/served OpenAPI before future wiring; distinguish liveness/model-list success from management permission and inference readiness.

Plans 0–10 cover the completed Mock prototype, integration readiness review and final QA. The subsequent [real text chat integration](docs/live-chat.md) is now available through explicit server configuration. Real management, analytics and logs are now enabled through the separate management mode; testing does not grant gateway permissions.

M6 adds [bounded read continuation and expiring control](docs/phase-1-architecture/m6-report.md). Complete read-round checkpoints can create a fresh explicitly consented attempt; prior file/command effects never replay. Update Agent and clients together for controller lease renewal.

Current [M7 release audit](docs/phase-1-architecture/m7-report.md), [scope matrix](docs/phase-1-architecture/m7-release-matrix.md) and [local VSIX artifact](docs/phase-1-architecture/m7-artifacts.md) distinguish observed local-preview behavior from missing Phase 1 requirements. No public release is claimed.
