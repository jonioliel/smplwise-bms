# CR-ROUTER-SQL-2620 — Router SQL ratchet over the whole router layer

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-CR-ROUTER-SQL-2620-1 / AT-CR-ROUTER-SQL-2620-1:** tests/test_router_sql_ratchet_2620.py holds every router module (routers/ and any APIRouter module) at or below its baseline of execute calls and SQL literals, and is listed on tests/gate_always_run.json; no product code changes; merged into the 2.62.0 train (release/2620-all), change note docs/changes/CR-ROUTER-SQL-2620.md.

## Deliverables
- Branch pilot/CR-ROUTER-SQL-2620, change note docs/changes/CR-ROUTER-SQL-2620.md, backend test_router_sql_ratchet_2620

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
