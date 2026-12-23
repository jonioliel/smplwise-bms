# TRUE-RESULTS-2780 — Every result is announced with the state that proves it; an inquiry is sent from a browser that keeps nothing

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SCREEN-FIXES-2780, RESIDENT-SAME-PERSON-2780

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
- **R-TRUE-RESULTS-2780-1 / AT-TRUE-RESULTS-2780-1:** A result is announced only after the state it stands on was read, on every screen of the list; a read that failed or shows the state of before says so, with a key that only reads; a new place fails the check. A resident's inquiry is sent, or says it was not and keeps its text, also when the browser keeps nothing; the committee tab is drawn for whoever is here when its part arrives

## Deliverables
- docs/changes/TRUE-RESULTS-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
