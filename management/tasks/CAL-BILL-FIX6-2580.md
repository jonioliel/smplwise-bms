# CAL-BILL-FIX6-2580 — Calendar sync fixes of the sixth deep review (group R258B) on top of CAL-BILL-2580; migration 0229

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
- **R-CAL-BILL-FIX6-2580-1 / AT-CAL-BILL-FIX6-2580-1:** Calendar sync fixes of the sixth deep review (group R258B) on top of CAL-BILL-2580; migration 0229; merged into the 2.58.0 train, change note docs/changes/CAL-BILL-FIX6-2580.md.

## Deliverables
- Branch pilot/CAL-BILL-FIX6-2580, change note docs/changes/CAL-BILL-FIX6-2580.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
