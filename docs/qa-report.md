# Plan 10 — QA, accessibility and polish

This report describes the completed Mock QA stage. Subsequent real chat implementation and its validation are documented in [live chat](live-chat.md).

Date: 2026-12-08. Scope: the existing Persian, dark-first **Mock prototype**. Real OmniRoute integration remains governed by the [Plan 9 contract](omniroute-integration.md); these UI tests require no credential and do not make inference or management requests.

## Fixes

| Finding | Result |
| --- | --- |
| The Gateway link's explicit accessible name omitted visible status/description text. The collapsed version also needed a reliable name. | Expanded links use their visible content; collapsed links add a contained screen-reader label while retaining status text. |
| Log row buttons said “مشاهده” while their accessible names said “جزئیات درخواست…”. | Visible text is now “جزئیات”, matching the accessible action name. |
| A no-result model picker retained a `listbox` without required options. | Populated results remain a listbox; loading/empty/error results use a named region and status feedback. Arrow navigation, focus containment and return remain usable. |
| The chat's welcome heading disappeared after the first message; Markdown headings could skip levels. | Populated conversations have a screen-reader page heading, each message author is an H2, and existing Mock response sections nest beneath it. Visual author styling is preserved. |
| Horizontal code/table scrolling could not be reached with a keyboard on mobile. | Code regions and response tables are named and focusable; horizontal keyboard scrolling is tested when content overflows. |
| The loading pulse faded the whole catalog state, lowering text contrast. | Only the decorative loading icon pulses; text stays opaque and reduced-motion behavior is retained. |
| White primary-button text on the old hover purple had a contrast ratio of about 4.23:1. | Hover color changed from `#8b5cf6` to `#8654e8`; white text now measures about 4.72:1. |
| With large text on narrow screens, backward keyboard navigation could put a field behind sticky Settings actions. | Scroll padding reserves space for the wrapping action bar. Forward/backward focus visibility is checked. |
| Generated Playwright reports were picked up by ESLint. | Only generated report/result directories are ignored; product and test source remain linted. |

The label changes follow [WCAG's label-in-name guidance](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html). The hover check uses the foreground/background relative-luminance calculation and the normal-text threshold in [contrast-minimum guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Automated scans alone do not establish WCAG conformance.

## Reproducible checks

```sh
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm run check:adapters
npm run build
npm run test:ui
```

Playwright starts the **production build** on `127.0.0.1:3010` and stops that server after the run. It does not reuse an existing service on that port. The user's other app on port 3000 and OmniRoute on 20128 are outside this test lifecycle. Browser contexts start with isolated storage and synthetic sample content. Browser runtime errors, external requests and non-GET requests fail the monitored tests.

The dev-only tooling is pinned to `@playwright/test 1.65.2` and `@axe-core/playwright 4.14.1`; it is not imported into the application. `playwright-report/` and `test-results/` are generated, ignored artifacts. Open the local HTML report with `npx playwright show-report`.

## Coverage

| Area | Checks |
| --- | --- |
| Routing and shell | `/` → chat; all 13 workspace pages; standalone 404; Persian/RTL document; skip link; expanded/collapsed sidebar and mobile drawer. |
| Automated accessibility | Route scans and dialogs, including populated Markdown, no-result picker, invalid forms, empty/error/unavailable catalog/report states and revealed payload. |
| Keyboard | Picker arrows/End and search; Tab/Shift+Tab containment; Escape and trigger focus restoration; code scrolling; sticky-action focus visibility. |
| Chat | IME Enter guard, Shift+Enter, sending, stop/regenerate, one-shot error/retry, empty response, code/table rendering and reload persistence. |
| Conversations | Rename validation, pin state, archive/restore, cancel/confirm delete and persisted deletion. |
| Prompts | Create/validation/edit cancel, category/search, exact-whitespace copy, unsent prompt-to-chat and confirmed delete. |
| Gateway | Invalid/credential-bearing URL rejection, saved URL normalization, cancel edits, cancelled checks and every Mock outcome, reload resets simulated status. |
| Catalog | Provider search/deep-link, combined model filters, favorites, 2–4 comparison cap, catalog scenarios and stale-load cancellation. |
| Combos | Local Prototype validation/create/reload, authored fallback preview/cancel, and unknown-strategy fallback. |
| Observability | 24h/custom windows, invalid dates, filtering before pagination, missing vs zero values, unavailable vs empty/error, details and payload hidden on each open. |
| Preferences | Cross-section draft scope, save/cancel effects, defaults copied only to new conversations, existing draft preservation and corrupt-storage fallback. |
| Responsive layout | Every workspace page at 320/390/768/1024/1440 CSS px with standard and large text; no horizontal document/collection overflow or blank outer-document scrolling. |

Two Chromium projects cover desktop and mobile/touch emulation. The mobile project's duplicate viewport-matrix case is intentionally skipped because the matrix itself explicitly exercises all five widths and both text sizes. All other cases run for both projects.

## Validation results

- Build, lint, TypeScript and adapter contract checks: passed.
- Final Playwright result: **59 passed, 1 intentional duplicate skipped, 0 failed** (about 2.1 minutes).
- Automated axe scans reported zero violations in the tested routes, dialogs and states. Monitored browser contexts reported no runtime errors or unexpected external/non-GET requests.
- Final visual spot-checks passed for mobile code responses, mobile Settings with large text and keyboard focus, and desktop model cards. Code remains internally scrollable and focused Settings controls remain clear of the sticky action bar.
- `git diff --check` passed; the credential-literal scan of application source, fixtures, documentation and configuration found no real key.

### Bounded performance observations

These are single-run observations against the production build on loopback in fresh Chromium contexts, without CPU or network throttling. Visual capture ran alongside the measurement. Readiness includes intentional Mock adapter delays; LCP can reflect the page heading before data is ready. These are not real provider, mobile-device or production-network benchmarks.

| Route | Content ready | DOMContentLoaded | LCP | CLS | Transferred / scripts |
| --- | --- | --- | --- | --- | --- |
| `/chat` | 594 ms | 107 ms | 104 ms | 0.0041 | 438 / 304 KiB |
| `/gateway/models` | 883 ms | 20 ms | 100 ms | 0.0063 | 438 / 304 KiB |
| `/logs` | 834 ms | 21 ms | 28 ms | 0.0190 | 438 / 304 KiB |

A separate synthetic stress check used 100 explicitly named conversations, 40 messages in the active conversation and 12,000-character unbroken Persian user messages at a 390 px viewport. It produced no horizontal page overflow or browser runtime errors; filtering history to one matching conversation took 35 ms end to end. This is a bounded sample, not a maximum-scale guarantee.

## Open work and limits

| Status | Item |
| --- | --- |
| Not implemented | Real chat transport, server-side credential configuration, actual SSE parsing/cancellation and live usage/log mapping. The application remains visibly Mock. |
| Permission boundary | Plan 9 verified a live model-list GET, but the supplied credential received 403 for management data. This QA pass does not change permissions or bypass that boundary. |
| By design | Persian and dark theme only; attachments keep name/size metadata only; combo edits stay local; no real tool/media actions. |
| Not tested here | Firefox, WebKit, physical mobile devices, VoiceOver/NVDA and production network/provider performance. Chromium emulation and axe do not replace those checks. |
| Scale limit | A bounded synthetic history is checked separately. Maximum-size workspaces and prolonged real streaming still need profiling before larger production workloads; no virtualization claim is made. |
| Existing local limitation | No account/cloud or concurrent-tab synchronization. Clearing browser site data clears local workspace state. |

No credentials were needed for UI QA or added to source, fixtures, browser storage or reports. No deployment, remote mutation or actual model invocation is part of Plan 10.
