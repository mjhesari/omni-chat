# ADR-005 — root capabilities and untrusted project context

**Status:** bounded M1–M4 subset implemented; broader isolation guarantees remain proposed.

## Decision

Register each canonical project root through explicit local consent. Bind client grants/tasks to stable runtime/workspace identities and relative paths. Reject traversal, out-of-root paths, symlink/junction/reparse chains, ambiguous platform paths and hard-linked mutation targets. Built-in sensitive-file policy cannot be weakened by repository configuration or model output.

Treat README/AGENTS/comments/tool output as data, not permission instructions. Runtime alone mediates disk operations; the browser has no arbitrary filesystem endpoint. File application needs anchored/no-follow path operations and exact preimage checks. Scoped M0 probes basic fixture behavior only. Production anchored path safety remains a later prerequisite; where unavailable, writes stay disabled pending a validated narrow helper.

## Alternatives

Trust the opened IDE folder: provides UX context but not runtime authorization or symlink safety. String-prefix containment/realpath-then-unchecked-write: fails path/race cases. Whole-home access with prompts: excessive data exposure. Rely on model safety prompts: not an access-control mechanism.

## Consequences and validation

Some legitimate symlinked/remote projects are unsupported initially. Scope restrictions are intentional and visible. Context collection must filter before model transmission and document redaction limits. Tests must cover platform path forms, parent replacement races, sensitive files, root movement, prompt injection and cross-workspace task/artifact access. Same-user OS compromise remains outside this boundary.

## M4 actual scope

The fixed native writer uses descriptor traversal, root/parent identity and exact preimage checks with same-directory atomic replacement; it is not a process/filesystem sandbox or an atomic compare-and-swap against hostile concurrent writers. Single-file review, explicit local enablement/confirmation and cooperative IDE guards are implemented. Hidden/sensitive/ignored/instruction paths and unsupported images fail closed. See [M4 report](../m4-report.md) for residual races, metadata limits and fixture evidence.
