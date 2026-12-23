# RELEASE-2780-TRAIN — Release train 2.78.0: every electricity meter on one screen, many meters connected in one action, and fixes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-RELEASE-2780-TRAIN-1 / AT-RELEASE-2780-TRAIN-1:** The boarding branches merge onto 2.77.0 as published (v2.77.0, 97669d080); the generated files are regenerated, never hand-merged; two migrations, 0261 and 0262; the UI is rebuilt with the bundle budget enforced; a full runner gate is green (or its failures are fixed and a targeted re-run is green); the train document lists what boarded, what did not and what was not run

## Deliverables
- release/2780-all, docs/changes/RELEASE-2780-TRAIN.md, the 2.78.0 release commit, tag and add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
