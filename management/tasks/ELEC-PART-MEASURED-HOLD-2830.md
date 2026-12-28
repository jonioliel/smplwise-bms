# ELEC-PART-MEASURED-HOLD-2830 — An automatic electricity bill of a part of the period waits for a person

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
- **R-ELEC-PART-MEASURED-HOLD-2830-1 / AT-ELEC-PART-MEASURED-HOLD-2830-1:** An automatic bill of a part of the period waits for a person, with a setting for each kind

## Deliverables
- docs/changes/ELEC-PART-MEASURED-HOLD-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
