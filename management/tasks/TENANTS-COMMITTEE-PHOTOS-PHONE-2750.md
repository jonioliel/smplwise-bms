# TENANTS-COMMITTEE-PHOTOS-PHONE-2750 — Tenant Relations: the committee mode on the residents' page shows a committee inquiry's attached photo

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
- **R-TENANTS-COMMITTEE-PHOTOS-PHONE-2750-1 / AT-TENANTS-COMMITTEE-PHOTOS-PHONE-2750-1:** In committee mode an inquiry with an attached photo shows it in the conversation (tap to enlarge, close returns to the same place), through the existing committee photo route only; no photo of a management inquiry or of another building is ever requested; the residents' page budget holds; Hebrew and English; evidence on three sizes; red first.

## Deliverables
- Frontend change on the residents' page, unit and evidence specs, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
