# BILL-WHOLE-STORY-2800 — The bills of 2.80 as one story: all the bills and the days without a bill are what was measured, after every step

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-SAME-DAYS-WARN-2800, TURNOVER-HOUR-AND-CARD-2800, METERS-CONNECT-MIXED-2800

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
- **R-BILL-WHOLE-STORY-2800-1 / AT-BILL-WHOLE-STORY-2800-1:** After every step the bills, the hours between two customers and the days without a bill are what the meters measured; No hour is on two bills and none is on none; A resident gets his own bills, and every other bill is the same answer as one that does not exist

## Deliverables
- smplwise_vms/backend/tests/test_bill_whole_story_2800.py
- smplwise_vms/backend/tests/bill_whole_story_world.py
- docs/changes/BILL-WHOLE-STORY-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
