# DOOR-AUTOMATION-SHARD-DB-FLAKE — 26 setup errors in one backend shard of the 2.70 gate: test apps' pooled database connections reached the open-file limit; they are closed after every test (the 2.71 train)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** qa | **Hardware:** False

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
- **R-DOOR-AUTOMATION-SHARD-DB-FLAKE-1 / AT-DOOR-AUTOMATION-SHARD-DB-FLAKE-1:** Test fixtures only: tests/support/db_pools.py records every pooled Database handle weakly and close_all() closes their idle connections; a pytest_runtest_teardown wrapper in tests/conftest.py calls it after every test's fixtures are torn down, so a long backend shard no longer piles up open files until a full garbage collection (the 26 'unable to open database file' setup errors of test_door_automation_295 in the 2.70 gate run 1). A module-scoped app keeps working; the shards' soft limit is not raised. test_db_pools_closed proves it, with a Linux reproduction that fails without the closing and passes with it. Change note docs/changes/DOOR-AUTOMATION-SHARD-DB-FLAKE.md.

## Deliverables
- Branch pilot/GATE-HARDEN-2710 (cut from release/2700-all at 219f0d797; code 5e79a8d8c, head 6364dee42, shared with GATE-BUILD-RESIDENT): smplwise_vms/backend/tests/support/db_pools.py, tests/conftest.py (the teardown hook), tests/test_db_pools_closed.py, change note docs/changes/DOOR-AUTOMATION-SHARD-DB-FLAKE.md; no product code

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
