# SAFETY-LINK-SHIFT-2870 — "no connection to the safety detectors" reaches the shift

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-SAFETY-LINK-SHIFT-2870-1 / AT-SAFETY-LINK-SHIFT-2870-1:** "no connection to the safety detectors" is an alert of its own and reaches whoever is on shift

## Deliverables
- docs/changes/SAFETY-LINK-SHIFT-2870.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
