# OPENING-READING-CORRECTED-2830 — The opening reading of a meter, after the bill was issued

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
- **R-OPENING-READING-CORRECTED-2830-1 / AT-OPENING-READING-CORRECTED-2830-1:** The opening reading of a meter is typed in the draft of a corrected bill

## Deliverables
- docs/changes/OPENING-READING-CORRECTED-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
