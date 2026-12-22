# SCREEN-FIXES-2780 — Results announced with the state that proves them; the committee's review names the building; the file import fits its height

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
- **R-SCREEN-FIXES-2780-1 / AT-SCREEN-FIXES-2780-1:** A result is announced only after the state it stands on was read, and a failed read says so with a key that only reads; the review before sending names the picked building; the import's picture fits the height

## Deliverables
- docs/changes/SCREEN-FIXES-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
