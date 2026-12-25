# VIRTUAL-METER-UI-2810 — The screens of the virtual meters

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** VIRTUAL-METER-2810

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
- **R-VIRTUAL-METER-UI-2810-1 / AT-VIRTUAL-METER-UI-2810-1:** A virtual meter is marked as one wherever it stands; A meter that would be counted twice is said, also when the meters are chosen by hand; What is missing in the sum is said, with the day

## Deliverables
- docs/changes/VIRTUAL-METER-UI-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
