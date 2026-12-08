# M0 — local foundation preparation report

**Date:** 2026-12-08. **Status:** completed for the user's narrowed M0 scope; runtime and later milestones remain unimplemented/unapproved.

## Approved scope

The user approved only local architectural investigation/preparation:

- Local Agent runs on the user's computer, never a remote server.
- Web App and Agent are on the same computer.
- Agent access is restricted to the explicitly selected workspace.
- Communication is local and authenticated.
- Free command execution stays disabled.
- Future IDE clients reuse the engine; no extension/complete agent implementation in M0.

This supersedes the earlier broad M0 platform/model/container spike. Paid model probes, production file mutation, dependency selection/installation, command sandbox execution and IDE implementation are deferred. Approval of M0 is not approval of M1–M7 or all six proposed ADR implementations.

## Deliverables

1. A dependency-free, repeatable foundation probe: [scripts/check-agent-foundation.mjs](../../scripts/check-agent-foundation.mjs).
2. An observed [platform matrix](platform-matrix.md), with tested versus unverified capabilities.
3. Updated plan/architecture approval status and explicit remaining gates.

The script is a **test fixture**, not an Agent Runtime, reusable filesystem tool, secure pairing implementation or installed service. It exports no application API and is not imported by the app. Its local listener serves one synthetic fixture response and exposes no project/filesystem/command operation. It closes after the checks. It does not read project contents or environment files, call models, launch children or install dependencies.

## Verified evidence

Run:

```sh
node scripts/check-agent-foundation.mjs
```

Observed: **28 passed, 0 failed** on the host in [platform matrix](platform-matrix.md).

| Area | Checked behavior | What this does not prove |
| --- | --- | --- |
| Workspace paths | Selected temporary root read; ten escaping/ambiguous path forms rejected; sibling-prefix escape denied | A production root/grant implementation or coverage on other OSs |
| Content exclusions | Sensitive fixture and oversized file rejected; no real project/private file read | Comprehensive secret detection |
| Filesystem | Leaf/parent symlink rechecks, hardlink denial, `O_NOFOLLOW` leaf open, owner-only fixture modes | Race-free parent-directory anchoring throughout a real apply |
| SQLite | Temporary database rollback; transactional task/event commit; foreign-key/duplicate constraints; close/reopen | Application migrations, crash consistency under fault injection or selected production driver/version |
| Pairing primitive | Synthetic challenge bound to workspace/client, expiry and single redemption | Real CLI confirmation, BFF cookie/session/CSRF integration, rotation/revocation or durable grants |
| Local transport | Actual ephemeral IPv4 loopback listener; missing/wrong credential, hostile Origin and wrong Host denied; valid native credential accepted; no CORS grant; no command route | Production pairing, browser integration, TLS, IPv6 or local-process compromise resistance |

The initial restricted-shell run could not bind loopback (`EPERM`); transport checks consequently failed. The unchanged fixture was rerun with the necessary local-listener permission and all 28 checks passed. This is a harness permission difference, not a bypass of an app authorization rule. The listener was temporary and no existing service was stopped.

## Foundation decisions retained

- Keep root Next.js/Route Handlers and existing general chat/management.
- Future browser path: same-origin Web App → local BFF → authenticated native loopback client → local runtime. No direct browser filesystem access or public relay.
- Future runtime/engine independent of Next/DOM/editor APIs. Protocol and model ports remain suitable for a later IDE adapter.
- Future workspace API uses registered workspace IDs/relative paths and grants, not arbitrary browser-supplied roots.
- Commands remain unavailable; a command name such as test/build never bypasses future approval/isolation.
- Dedicated structured agent protocol remains a proposal; current text-only chat continues rejecting tool-call responses.

These are prepared design choices, not claims that their runtime implementation exists.

## Gates deliberately left closed

1. **Production workspace access:** no root registration/tool API exists. Fixture containment is not shipped authorization. Safe anchored parent operations and supported OS behavior require further validation before any writes.
2. **Production pairing:** no persistent challenge/grant/session implementation is added. BFF sessions, CSRF, expiry/rotation/revocation and browser/end-to-end tests belong to M1.
3. **Agent engine/model compatibility:** no agent loop, new model request or paid probe. Native SQLite availability is evidence only for the observed Node version. No universal model capability assumption.
4. **Effects and sandbox:** no file apply, process runner, terminal/PTY, container launch or image download. Docker CLI presence is not sandbox readiness. No host-shell fallback.
5. **IDE:** no extension package or engine duplication. Cursor version was identified; compatibility is untested.

## Change boundary

Only the standalone probe script and architecture/plan documentation are added/updated. Existing `app/`, `components/`, `features/`, `lib/`, tests, package manifests/lockfile and previous check scripts remain unchanged. No package tree, `src/`, dependencies, service deployment, application database/migration or persistent runtime data is created. Temporary test tables/files are removed by the probe.

## Next authorized boundary

M0 is complete as scoped. A later explicit M1 instruction would implement the paired read-only local runtime/BFF slice, using these evidence limits. It would not automatically authorize commands, file mutation or a full IDE extension.
