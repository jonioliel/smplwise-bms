# VIRTUAL-METER-2800 — A sum of meters is shown as a virtual meter

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** ELEC-ONE-PLACE-2790, METER-TOTALS-2790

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
- **R-VIRTUAL-METER-2800-1 / AT-VIRTUAL-METER-2800-1:** The mockup was approved before the development; Any group of meters can be shown as one virtual meter, with its consumption and the meters it is made of; A virtual meter says that it is a sum, and which of its meters did not report; A virtual meter is not counted again in the sum of a building; The calculation of an existing bill does not change

## Deliverables
- The mockup, then the change record
- docs/changes/VIRTUAL-METER-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
