# METERS-DIRTY-DATA-2820 — The bill of a meter does not depend on the order, the pace or the repetition of its reports

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-REPLAY-2820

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
- **R-METERS-DIRTY-DATA-2820-1 / AT-METERS-DIRTY-DATA-2820-1:** Each case has a test from the report to the bill, with an amount computed by hand; 300 meters that were cut off together are each counted exactly; A request that changes nothing in the automatic bills is refused

## Deliverables
- smplwise_vms/backend/tests/test_meters_dirty_data_2820.py
- smplwise_vms/backend/smplwise/routers/energy_billing.py
- docs/changes/METERS-DIRTY-DATA-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
