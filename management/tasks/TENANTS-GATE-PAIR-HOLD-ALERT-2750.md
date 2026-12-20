# TENANTS-GATE-PAIR-HOLD-ALERT-2750 — Tenant Relations: repeated pairing holds on one card raise a health warning for the manager

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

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
- **R-TENANTS-GATE-PAIR-HOLD-ALERT-2750-1 / AT-TENANTS-GATE-PAIR-HOLD-ALERT-2750-1:** When a resident card enters the pairing hold a configurable number of times in a window (default: three in 24 hours), the management health shows an orange warning naming the building and the unit (never the phone number), cleared when the hold is resumed or the window passes; no permanent banner; no message to the resident; red first.

## Deliverables
- Backend counter and health line, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
