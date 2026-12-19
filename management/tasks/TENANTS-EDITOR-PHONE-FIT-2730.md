# TENANTS-EDITOR-PHONE-FIT-2730 — Tenant Relations: on a phone the resident card editor holds about 50 px more than it shows, so its dialog scrolls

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
- **R-TENANTS-EDITOR-PHONE-FIT-2730-1 / AT-TENANTS-EDITOR-PHONE-FIT-2730-1:** At 390x844 the card editor dialog shows all its fields and buttons with no scroll in the dialog or the screen (the no-scroll rule for control screens), with the desktop and tablet layouts unchanged; an evidence test measures it at the three sizes. Target 2.73.

## Deliverables
- A branch of its own, the layout fix, evidence at three sizes, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
