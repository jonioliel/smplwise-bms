# SHIFT-FOLLOWUPS-2830 — What the shift area left for 2.83

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-SHIFT-FOLLOWUPS-2830-1 / AT-SHIFT-FOLLOWUPS-2830-1:** A date more than a year ahead is said, a limit of open requests to swap, reminders to a worker of the team; server and screens (`SHIFT-FOLLOWUPS-2850.md`)

## Deliverables
- docs/changes/SHIFT-FOLLOWUPS-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
