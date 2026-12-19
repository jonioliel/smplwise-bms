# TENANTS-PRIVACY-LOG-BUILDING-2730 — After a card moves between buildings, the log rows of its privacy request are written under the first building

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
- **R-TENANTS-PRIVACY-LOG-BUILDING-2730-1 / AT-TENANTS-PRIVACY-LOG-BUILDING-2730-1:** Privacy request log rows are written under the card's current building. Test first. Target 2.73.

## Deliverables
- A branch of its own, a test, the fix, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
