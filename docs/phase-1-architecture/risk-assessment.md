# E. Risk assessment and open gates

**Proposed mitigations, not current controls.** Severity prioritizes potential impact, not an exploit probability claim.

| Risk | Severity | Mitigation / release evidence |
| --- | --- | --- |
| Privileged local service reachable by hostile websites/native clients | Critical | Loopback only; no browser CORS/cookies on runtime; explicit pairing, native grants, Host/Origin checks, session/CSRF on BFF; hostile-client tests |
| Repository/model command exfiltrates host secrets or changes files | Critical | Bounded read policy; isolated filtered task copy, no network/secret mounts; exact command approval; no host-shell fallback; malicious script test |
| Path traversal, symlink/junction race or Windows-specific path bypass | Critical | Canonical identities plus safe no-follow/anchored operation; M0 basic fixture evidence only; require production proof before enabling writes |
| Approval replay/stale content or two-client race | High | Digest, task/attempt/workspace/revision binding, single-use transactional decisions and control lease; dirty-buffer/preimage tests |
| Crash after command/apply leads to duplicate effects | High | Write-ahead journal, receipts, interrupted state, explicit checkpoint resume; never replay uncertain effects |
| General chat loses compatibility during extraction | High | Preserve `/api/chat` contract and parser; portable framing extraction behind regression checks; separate agent protocol/routes |
| Tool-call/argument/required reasoning replay differs by model | High | Capability evidence, exact-ID probes, bounded structured parsing; enable one verified target first; no silent plain-text execution |
| Combo fallback reaches a tool-incompatible member | High | Verified capability envelope or disable combo for agent execution; single-model initial target |
| Shared profile becomes stale or exposes management credential | High | Explicit one-time adoption, stable identity/revision, runtime sole writer, inference-only engine port; Next legacy mode remains available when not adopted |
| Browser HTTPS/CORS/local-network restrictions | Medium for confirmed topology | Same-origin local BFF avoids direct browser-to-runtime hop; cross-origin/hosted topology requires new ADR/auth/relay, not a bypass |
| UI disconnect leaves runaway run or cancels unrecoverably | High | 60-second controller lease, bounded execution, replay-only SSE; explicit cancel/checkpoint resume tests |
| SQLite/OS credentials mismatch Node/editor versions | Medium | Runtime runs independently of extension's Node; pin/test runtime/driver, private state and OS ACL gates; no blanket dependency assumption |
| Container not installed, image cannot run, offline dependencies absent | High schedule risk | Read/proposal MVP first; commands fail closed; operator setup/preprovisioned images; no completion claim until command slice works |
| Cross-platform line endings, case rules, permissions and process trees | High | OS-specific fixtures and sandbox validation; preserve encoding/EOL; unsupported targets explicit rather than silently unsafe |
| Extension placed in remote host or dirty editor hides real disk | High | Local `file:` roots only; location/trust check; save/discard before proposal; stable diff preview, no extension-side writes |
| Cursor API/distribution compatibility | Medium | Stable VS Code API subset, no Copilot-specific extension dependency, explicit VSIX smoke tests on recorded versions; no parity claim before evidence |
| Over-scoping into desktop/cloud/multi-agent frameworks | High schedule risk | One runtime/run, five packages, local HTTP+SSE, fixed tools, no generic plugin/relay/worktree platform; milestone exit criteria |
| Secret/context retained or sent to a different gateway/workspace | High | Runtime/workspace/profile-bound transcripts, explicit context provenance and adoption; deny private files, redaction, retention controls |

## Decisions resolved from repository/user input

- Keep current root Next app/BFF, TypeScript and OmniRoute; no new `src/` or backend framework.
- Two UI adapters share an independent runtime; no duplicated engine in extension.
- Web and runtime co-located on one computer (user-confirmed); no cloud accounts/relay prerequisite.
- Existing history/general chat stays intact; new coding tasks use a separate identity-bound store.

## Information missing before implementation/release

| Gate | Missing evidence | Proposed default / consequence |
| --- | --- | --- |
| G1. Host matrix | Exact target OS/filesystems and VS Code/Cursor/browser versions | M0 records actual targets; macOS/Linux/Windows are candidates, not already supported claims |
| G2. Execution environment | Availability/permission to use an approved container engine and pinned images | Commands disabled until validated; installation requires future authorization |
| G3. Model contract | Actual tool-capable target, limits and complete tool-result round trip | Operator-triggered non-destructive probe after approval; no hardcoded model name or automatic paid probes |
| G4. Runtime/storage | Supported standalone Node version, SQLite driver and OS secret-store library | M0 current-host native SQLite probe only; production driver/secret-store compatibility remains open; the Next engine floor is not sufficient evidence |
| G5. OS path primitives | Safe anchored read/apply behavior including parent races and native permissions | Use validated platform implementation/helper or keep mutation unavailable; no string-check fallback |
| G6. Product acceptance | Intended meaning of supported resume | This proposal limits resume to reconciled safe checkpoints; no arbitrary command/provider-stream continuation |

These gates are not requests to install tools now. The planning package is complete without assuming their answers; their respective later milestones must resolve them before enabling effects.

## Narrowed M0 outcome

The user subsequently approved investigation/preparation only. [Platform matrix](platform-matrix.md) resolves host/Node and CLI identification for the current machine; the fixture validates basic read exclusions, leaf no-follow, SQLite and native loopback feasibility. G2/G3/production G4/G5 remain explicitly deferred before their corresponding effects. M0 completion does not grant those capabilities or approve M1–M7.
