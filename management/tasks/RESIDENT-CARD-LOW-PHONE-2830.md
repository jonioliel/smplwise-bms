# RESIDENT-CARD-LOW-PHONE-2830 — The resident's card of a unit is whole on a low phone screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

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
- **R-RESIDENT-CARD-LOW-PHONE-2830-1 / AT-RESIDENT-CARD-LOW-PHONE-2830-1:** At 390x620, and with the keyboard open, the end of the resident's card is not cut; the exemption for a card at rest on a low phone leaves customer-strip-one-frame-2820

## Deliverables
- frontend/src/tenants

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
