# WATER-OPENING-READING-2830 — An opening reading in the draft of a water bill, and a reading that changes nothing is not "saved"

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
- **R-WATER-OPENING-READING-2830-1 / AT-WATER-OPENING-READING-2830-1:** An opening reading in the draft of a water bill; a reading that changes nothing is not said to be saved, and whether the reason is told is a setting

## Deliverables
- docs/changes/WATER-OPENING-READING-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
