# BACKEND-TEST-REGISTRY-PRUNE — Backend tests: remove the per-database registry entries of a test database at teardown

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P4 | **Status:** BACKLOG

**Owner role:** engineering | **Hardware:** False

**Dependencies:** None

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
- **R-BACKEND-TEST-REGISTRY-PRUNE-1 / AT-BACKEND-TEST-REGISTRY-PRUNE-1:** The per-database entries of a test database (db._gates, rbac._CUSTOM_CACHE, energy_store._STORES, bridge_keys._BOOT_HW) are removed at teardown through smplwise.test_reset; the memory probe shows these registries no longer grow with the number of tests; the suite still passes; product code unchanged; change note

## Deliverables
- smplwise.test_reset and the test teardown in smplwise_vms/backend/tests/; docs/changes/BACKEND-TEST-REGISTRY-PRUNE.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
