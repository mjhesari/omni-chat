# Connection settings and interface language

OmniDesk now configures OmniRoute at **Settings → Connection** (`/settings/connection`). An env file is optional. On a fresh installation, start the app, enter the gateway's root HTTP(S) address and chat API key, enable management if required, then choose **Test connection** and **Save and apply**. A `/v1` suffix is accepted and normalized. Management needs a key with `manage` or `admin` scope; a separate management key is optional and otherwise the chat key is used. The test reports chat and management access separately and does not save or mutate gateway data.

Saved settings take precedence over legacy environment values and apply without restarting. They live in ignored `.omnidesk/connection.json`, written atomically with file permissions `0600`. They are local server credentials, not encrypted at rest. Keep this directory private and persistent if deploying in a container. The browser receives only the connection name/address, mode and key-presence flags. Password fields are always empty after saving; leaving them blank retains existing credentials for the same address. Changing the address requires entering a new chat key and never carries the previous keys to the new destination. An explicit checkbox removes a separate management key. Revision checks reject stale forms.

This remains a personal app bound to loopback. Local Host/Origin validation is retained, and writes require the matching Origin. `OMNIDESK_APP_ORIGIN` can pin the exact app origin; without it, the incoming loopback Host defines that origin. Public multi-user hosting still requires authentication. Changing workspace mode refreshes the workspace provider, retaining separate live and Mock conversation stores. Saving is disabled during an active generation.

**Settings → General → Interface language** supports Persian (RTL) and English (LTR). Save preferences to apply. The selected language persists in browser preferences and a non-secret cookie so subsequent page loads use the correct direction. Navigation, forms, buttons, statuses, validation messages and number/date formatting follow the selected language. Conversation text, operator-defined names, model IDs and existing prompt content remain user data and are preserved.

Live providers, models and combos reuse the original catalog card styles: status badges, facts, capabilities, favorites, comparison, details and contextual actions. Provider connection edits are inside provider details. Analytics uses recorded daily bars and model/provider breakdowns; unavailable fields stay unknown instead of receiving sample values.

## Validation

- `npm run check:settings`: env-free persistence, permissions, safe projection, origin protection, URL validation, destination-bound keys, revision conflicts, key fallback and read-only probes.
- `npm run test:settings`: desktop/mobile connection save/test/reload/discard, masked empty fields, no credentials in browser storage, English persistence, direction switching and accessibility/overflow checks across live routes.
- The existing Mock, gateway and management suites explicitly isolate their connection settings. Test credentials are synthetic. Run browser suites sequentially because reports share an output directory.

`OMNIDESK_CONFIG_FILE` overrides the private settings path for a writable deployment directory. `OMNIDESK_IGNORE_SAVED_CONNECTION=1` is only for isolated legacy-environment tests; do not enable it when configuring through the app.

## Completed verification — 2026-12-08

Build, TypeScript, ESLint, adapter boundaries and the gateway/management/settings contract checks passed. Browser coverage totals **99 distinct passing checks**: 59 Mock, 18 gateway chat, 16 management and 6 connection/language checks, counting the main runs and focused reruns after fixing outdated selectors/origin/count expectations. One duplicate mobile viewport-matrix case is intentionally skipped. Both desktop and mobile are covered, including axe accessibility checks, English route navigation, live model favorites/comparison and RTL/LTR switching. The viewport matrix checks 320–1440 px and standard/large text.

The real existing connection was saved through the app, and read-only chat/model and management probes both returned 200. Live cards were visually inspected with actual inventory. Private settings are ignored by Git and explicitly excluded from Next deployment traces; the public bundles and tracked application sources contain no configured credential literal. Existing upstream records were not changed during this UI/configuration work; mutation regressions use the synthetic gateway only.
