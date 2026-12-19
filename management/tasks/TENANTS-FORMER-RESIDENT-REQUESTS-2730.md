# TENANTS-FORMER-RESIDENT-REQUESTS-2730 — A former resident (card removed, not yet purged) has no way to ask for a copy or an erase while their data is still kept

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-TENANTS-FORMER-RESIDENT-REQUESTS-2730-1 / AT-TENANTS-FORMER-RESIDENT-REQUESTS-2730-1:** Management may record a copy or erase request on behalf of a removed card until its purge, with a second manager and without the 7-day wait (the former resident has no page to cancel from); after the purge, the leftovers (tickets, log rows) can be erased on request. A pending on-behalf erase of a card that is then removed keeps a way to object or is held for a second manager (review L3). Red tests first. Target 2.73.

## Deliverables
- A branch of its own, red tests, the fix, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
