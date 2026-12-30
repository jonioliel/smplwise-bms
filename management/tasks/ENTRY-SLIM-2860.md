# ENTRY-SLIM-2860 — The entry chunk sheds the code that only later screens use

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-ENTRY-SLIM-2860-1 / AT-ENTRY-SLIM-2860-1:** The file that is loaded before the first screen is about 10 percent smaller; the rest of the code comes with the screen that uses it

## Deliverables
- docs/changes/ENTRY-SLIM-2860.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
