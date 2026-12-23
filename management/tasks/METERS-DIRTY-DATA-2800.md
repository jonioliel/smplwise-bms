# METERS-DIRTY-DATA-2800 — The bill of a meter under reports as they come in a real building, checked to the bill with simulated meters

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-METERS-DIRTY-DATA-2800-1 / AT-METERS-DIRTY-DATA-2800-1:** The bill of a meter does not depend on the order, the pace or the repetition of its reports; Every case has a test that goes from the report to the bill and says what the bill is; A building of 300 meters is one of the cases; What a case finds is corrected in a row of its own

## Deliverables
- smplwise_vms/backend/tests/test_meters_dirty_data_2800.py
- docs/changes/METERS-DIRTY-DATA-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
