# SHIFT-SCREENS-2820 — The pages of the shift area

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SHIFT-AREA-2820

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
- **R-SHIFT-SCREENS-2820-1 / AT-SHIFT-SCREENS-2820-1:** The "Shift" area: who works now and until when, who is next and who is the backup, a weekly board, and the workers of each team. Set a team, its hours and its rotation, and the board fills itself. One shift can be changed, or everything from here on.; The steps of an alert are yours to set: the alert settings have three steps, each with its minutes and the people it goes to, and show by name how an alert would go out now.

## Deliverables
- docs/changes/SHIFT-SCREENS-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
