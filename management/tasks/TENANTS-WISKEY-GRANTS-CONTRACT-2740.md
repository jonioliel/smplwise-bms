# TENANTS-WISKEY-GRANTS-CONTRACT-2740 — Tenant Relations 1B: the interface contract with WisKey for granting and revoking a resident's door access and a guest code - documents, schemas and fixtures only

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** engineering | **Hardware:** False

**Dependencies:** TENANTS-1B-CR-2740

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "balanced",
  "review": "balanced",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-WISKEY-GRANTS-CONTRACT-2740-1 / AT-TENANTS-WISKEY-GRANTS-CONTRACT-2740-1:** No migration, no runtime module, no route and no call to WisKey. The contract states that Arx decides and WisKey executes and holds any codes (Arx stores no door code); the operations (create or link a person, apply scope, personal code create and rotate, revoke with read-back proof, read state, a one-time guest code, entry history); for each operation an idempotency key, a revision check, the unknown-outcome rule, a closed refusal vocabulary and rate limits; the authority model; when Arx must revoke; capability discovery and versioning; acceptance tests on fakes. Tests: every valid fixture passes its schema, every refusal fixture fails on the field it shows, the refusal vocabulary is closed and has Hebrew and English sentences, no stored shape has a code field, and no module under services/tenants imports a WisKey module. Change note docs/changes/TENANTS-WISKEY-GRANTS-CONTRACT-2740.md.

## Deliverables
- A branch of its own, the contract document, schemas and fixtures, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
