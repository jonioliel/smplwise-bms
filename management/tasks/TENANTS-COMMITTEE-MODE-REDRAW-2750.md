# TENANTS-COMMITTEE-MODE-REDRAW-2750 — Committee mode: a gate answer updates only what changed, so a click during a refresh is never lost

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
- **R-TENANTS-COMMITTEE-MODE-REDRAW-2750-1 / AT-TENANTS-COMMITTEE-MODE-REDRAW-2750-1:** In committee mode a gate answer (poll or push) no longer re-renders the whole page; only the parts whose data changed update, focus and an open confirm step survive, and a click that lands during a refresh is applied exactly once; unit test and evidence spec (phone and desktop); change note

## Deliverables
- the committee mode view in frontend/src/resident/ and its unit and evidence specs; docs/changes/TENANTS-COMMITTEE-MODE-REDRAW-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
