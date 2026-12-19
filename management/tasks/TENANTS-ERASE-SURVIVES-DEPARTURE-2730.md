# TENANTS-ERASE-SURVIVES-DEPARTURE-2730 — An open erase request of a resident whose card was removed is dropped by the hourly purge, and the content stays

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
- **R-TENANTS-ERASE-SURVIVES-DEPARTURE-2730-1 / AT-TENANTS-ERASE-SURVIVES-DEPARTURE-2730-1:** When the purge of a removed card meets an open erase request, it carries the erase out in full (the same steps as the management erase) and closes the request as done, logged; an open ticket of a purged card is closed as 'resident left' and then follows the normal retention clock (owner rule unanswered = recommendation: 1a, 5a). Red test first. Target 2.73.

## Deliverables
- A branch of its own, red tests, the fix, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
