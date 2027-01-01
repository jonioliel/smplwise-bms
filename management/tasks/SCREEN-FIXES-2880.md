# SCREEN-FIXES-2880 — Rows that stay when a screen is turned, a save without an answer, a sentence that was not true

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
- **R-SCREEN-FIXES-2880-1 / AT-SCREEN-FIXES-2880-1:** Turning the device keeps the rows that were looked at on the shift screens; the editor of a schedule opens again after a save without an answer; the "now" screen of a shift always shows at least one person, and a handover that waits for the reader is said in every state of it; "rings at night" is said only when something can ring

## Deliverables
- docs/changes/SCREEN-FIXES-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
