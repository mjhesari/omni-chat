# M7 Release Verification Plan

**Goal:** Produce a reviewable release-candidate evidence package for the actual M0–M6 bounded implementation, fix observed blockers, and keep unsupported requirements visible.

**Architecture:** Existing Web BFF/native Runtime/IDE boundaries stay intact. Add synthetic cross-client Web workflow coverage and isolated existing-editor smoke tooling; keep runtime safety review and scope matrix independent. No publication, actual user-workspace adoption, live inference, image download or global editor changes.

**Spec:** Phase 1 M7 and `docs/phase-1-architecture/{requirements,m3-report,m4-report,m5-report,m6-report}.md`.

## Verification authorization

The user explicitly approved the M7 exception to current AGENTS.md: final Web/Agent/VSIX builds, Agent + interface fixtures, existing-image Docker tests and extension checks in a temporary IDE profile. All executable verification runs at the final phase gate, sequentially. A failed command may be retried only once after fixes; do not repeat full successful suites.

After the two UI cases exhausted that original retry limit, the user explicitly approved one additional execution of only the corrected mobile-help and English-settings cases. Both final runs passed; no other successful checks were repeated for that confirmation.

## Work and ownership

- [x] Root: safe synthetic fixture and Web workflow for proposal reject/apply, independent client takeover, read checkpoint cancel/resume, bounded output and no replay. Scope test helpers to fixture-only processes/state.
- [x] Runtime explorer: read-only review of concrete recovery/lease/effect/transport blockers; root implements necessary fixes and targeted regression cases before the gate.
- [x] IDE worker: isolated existing Cursor extension-host/temporary VSIX install smoke (`scripts/ide-host-smoke.mjs`, `tests/ide-host/**`), no downloads or main profile writes. Record unsupported VS Code/matrix entries honestly.
- [x] Documentation worker: `m7-release-matrix.md` requirement/evidence/scope matrix; root consolidates final report/runbook and handoff.
- [x] Final gate: lint/typecheck; Web and Agent build; adapter/gateway/management/settings contract checks; complete Agent + pure IDE tests; explicit real Docker fixtures if existing image is available; VSIX package and isolated editor smoke; Web UI/gateway/management/settings/Agent Playwright suites sequentially. Capture bounded output and exact exit codes in temporary logs. No real model probe.
- [x] Fix observed failures using bounded failed-case retries, including the separately authorized final two-case exception above. Record blockers and release scope decision; do not label broader Phase 1 or Cursor support from incomplete evidence.

## Review focus

Synthetic credentials only; no .env reads; fixture state/config paths outside repository. Existing uncommitted user work must remain. Build artifacts stay ignored and are never credentials/state bundles. Editor smoke must own its temp processes/profile, preserve main editor, and never load the real project as the fixture workspace. Prior reports are historical evidence, not current M7 passing results.

## Gate disposition

Static/Agent build, four contract scripts, 62 Agent cases including real Docker, 3 pure IDE cases, VSIX package and actual disposable Cursor host passed. Gateway 18, management 16 and all 12 unique Agent browser cases have passing evidence after bounded failed-case retries. The separately authorized final mobile-help and English-settings runs each passed against the corrected production build: general UI now has passing evidence for all 59 non-skipped cases (1 deliberate skip), settings for all 6. No unresolved observed verification failure remains. Full release/scope acceptance remains blocked by the documented missing features and evidence; see M7 report and matrix.
