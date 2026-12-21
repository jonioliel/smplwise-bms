# RELEASE-2760-TRAIN — Release train 2.76.0: the residents' page drawn in place, the committee schedules' fresh read, relay confirmation and picked building, the review's fixes, one rule for the support document and the gate engine's anchor chain

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** IN_PROGRESS

**Owner role:** release | **Hardware:** False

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
- **R-RELEASE-2760-TRAIN-1 / AT-RELEASE-2760-TRAIN-1:** Every boarding branch has a green runner entry check; the branches merge onto 2.75.0 as published (release/2750-all 435f27f16) in the lead's order, with the generated files regenerated, never hand-merged; no migration; the residents' page entry stays within 44 KiB gzip; the UI is rebuilt with the bundle budget enforced; a full runner gate is green (or its failures fixed and a targeted re-run is green); the train document lists every row, merge, conflict and NOT_RUN.

## Deliverables
- release/2760-all, docs/changes/RELEASE-2760-TRAIN.md, the 2.76.0 release commit, tag and add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
