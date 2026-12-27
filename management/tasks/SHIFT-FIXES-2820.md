# SHIFT-FIXES-2820 — The shift screens: names whole, one shift fits a phone, the open alert keeps the handovers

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
- **R-SHIFT-FIXES-2820-1 / AT-SHIFT-FIXES-2820-1:** The shift screens: names whole, one shift fits a phone, the open alert keeps the handovers

## Deliverables
- docs/changes/SHIFT-SCREENS-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
