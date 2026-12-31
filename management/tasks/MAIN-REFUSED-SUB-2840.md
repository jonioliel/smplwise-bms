# MAIN-REFUSED-SUB-2840 — A main stream the recorder refuses is shown in the regular quality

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
- **R-MAIN-REFUSED-SUB-2840-1 / AT-MAIN-REFUSED-SUB-2840-1:** A camera whose high quality stream the recorder refuses plays in regular quality and says so; the limit of the recorder is named only when it had listed a main stream for that camera

## Deliverables
- docs/changes/MAIN-REFUSED-SUB-2840.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
