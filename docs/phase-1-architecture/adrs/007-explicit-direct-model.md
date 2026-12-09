# ADR-007 — locally confirmed direct model absent from public discovery

**Status:** Implemented in M2, based on the user's explicit model selection and verified live discrepancy.

## Evidence

The observed public `/v1/models` list (including canonical/dual variants) advertised 17 combos and no independent model. Management inventory reported `groq/openai/gpt-oss-20b` available. After the user explicitly selected it and approved a small synthetic test, direct inference completed a tool/result round trip and the portable serial engine completed one synthetic read. No project files were read/sent. The exact cause of the public omission was not established: observed `exposeCombosOnly` was false and exposure allow/deny lists were empty. No gateway setting was changed.

The pinned [upstream exposure predicate](https://raw.githubusercontent.com/cheaper-inference/OmniRoute/v3.8.53/src/shared/utils/modelExposureList.ts) and [catalog builder](https://raw.githubusercontent.com/cheaper-inference/OmniRoute/v3.8.53/src/app/api/v1/models/catalog.ts) distinguish advertisement filters from explicit dispatch. This explains why public omission alone cannot establish that an explicitly selected target is unusable; it does not establish which filter caused this instance.

## Decision

Default discovery still uses OmniRoute's public model list. A separate explicit ID action may consider a hidden independent model only when:

1. The caller is paired and accepts the synthetic-check cost for that exact ID/profile revision.
2. The runtime verifies an exact available direct-model record in current OmniRoute management inventory. A public combo, unknown ID or unavailable record is rejected.
3. The local operator approves the exact model/destination in the Agent terminal.
4. The same strict two-round synthetic tool/result test succeeds. No workspace data is supplied to the probe.

Only then does a private revision-scoped evidence record appear as a selectable direct model. The runtime rechecks management availability before each new task. Profile changes invalidate the entry. No public visibility is edited, provider credentials managed separately, combo fallback guessed or arbitrary text field treated as proof.

## Consequences

This is a deliberate narrow extension of the original public-inventory-only design. It uses existing upstream metadata plus a capability evidence cache, rather than maintaining another provider/model catalog. Hidden-model verification needs management read access and local approval; public model verification does not. Missing metadata/permission fails clearly. Gateway dispatch remains responsible for inference-key authorization. An independently callable model is not a guarantee of future provider availability or compatibility.

Sources: `packages/local-agent/model/gateway.ts`, `packages/omniroute-client/node/operator.ts`, `features/agent/model-task-panel.tsx`; tests: `tests/agent/gateway-profile.test.mjs`, `tests/agent-ui/model-agent.spec.ts`.
