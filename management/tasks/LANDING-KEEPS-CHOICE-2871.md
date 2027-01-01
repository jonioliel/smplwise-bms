# LANDING-KEEPS-CHOICE-2871 — A screen that is chosen while the settings are read stays, and the start screen does not take its place; it answers FLAKY-ARX-DEFAULT-2880; its document is `LANDING-KEEPS-CHOICE-2880.md`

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
- **R-LANDING-KEEPS-CHOICE-2871-1 / AT-LANDING-KEEPS-CHOICE-2871-1:** A screen that is chosen while the settings are read stays, and the start screen does not take its place; it answers FLAKY-ARX-DEFAULT-2880; its document is `LANDING-KEEPS-CHOICE-2880.md`

## Deliverables
- docs/changes/RELEASE-2871-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
