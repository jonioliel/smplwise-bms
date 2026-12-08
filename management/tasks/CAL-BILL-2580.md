# CAL-BILL-2580 — Calendar sync, billing, bus times and WhatsApp pacing (fourth deep review of 2.57)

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
- **R-CAL-BILL-2580-1 / AT-CAL-BILL-2580-1:** Calendar sync, billing, bus times and WhatsApp pacing (fourth deep review of 2.57); merged into the 2.58.0 train, change note docs/changes/CAL-BILL-2580.md.

## Deliverables
- Branch pilot/CAL-BILL-2580, change note docs/changes/CAL-BILL-2580.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
