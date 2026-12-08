# M0 observed platform matrix

**Observed on 2026-12-08; local host only.** This is not a release support/certification matrix.

| Component | Observed evidence | Status / consequence |
| --- | --- | --- |
| Host | macOS 15.8.3, build 24H241; darwin/arm64 | Initial investigation target; no Linux/Windows safety claim |
| Node | v26.5.1 | Existing host runtime; not a new version pin or compatibility guarantee for other releases |
| SQLite | Built-in `node:sqlite`/`DatabaseSync` loads; temporary rollback/commit/constraints/reopen pass | Candidate primitive; no additional driver installed, no app DB/migration created |
| Leaf filesystem flags | `O_NOFOLLOW` rejects a fixture symlink; owner-only directory/file modes pass | Observed on this filesystem; parent-handle race-free access remains unverified |
| Workspace boundaries | Temporary in-root read and conservative rejection/exclusion fixtures pass | Prototype checks only; not an application tool or production security layer |
| Local HTTP | Temporary IPv4 loopback binding, synthetic native auth and Host/Origin rejection pass | Basic transport feasibility; real pairing/BFF/session and IPv6 unimplemented |
| Docker CLI | 29.5.3, build d1c06ef | CLI presence/version only; daemon, images, network/resource containment untested; commands disabled |
| Cursor CLI | 3.33.23, arm64; standard application bundle present | Identification only; extension compatibility untested |
| VS Code | `code` CLI not found in the current PATH; standard application bundle not found at the checked location | No absence claim for other locations; no version/support claim |
| Browser | No browser/version or live pairing flow tested in M0 | Compatibility deferred to M1's end-to-end checks |
| OS credential store | No native keychain/secret-store access or dependency installed | Provider selection deferred; existing app credentials untouched |
| Model/tool capability | No live gateway/model probe | Unknown; no agent target enabled |

## Reproduction and safety

The probe command is [documented in the M0 report](m0-report.md). All filesystem and SQLite writes are confined to a newly created owned temporary fixture directory; the HTTP fixture uses an ephemeral loopback port and closes on cleanup. A sandbox may require explicit listener permission; blocked binding is a failure, not a silent pass.

`fixtureRead` in the probe is deliberately private to that test script and is not an approved production path resolver. It demonstrates current static/recheck behavior, not protection against an attacker replacing a parent between validation and open. Do not extract it into runtime tools without resolving that gate.

No dependency/runtime upgrade, container execution, credential inspection, model inference, application migration or project modification was performed.
