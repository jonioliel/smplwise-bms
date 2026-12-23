# RELEASE-2790-TRAIN — Release train 2.79.0: one customer card, one number for the use of a building, a transformer ratio that can be corrected, and fixes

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
- **R-RELEASE-2790-TRAIN-1 / AT-RELEASE-2790-TRAIN-1:** The boarding branches merge onto 2.78.0 as published (v2.78.0, e7b0db713); the generated files are regenerated, never hand-merged; the migrations follow 0262 without a gap; the UI is rebuilt with the bundle budget enforced; a full runner gate is green (or its failures are fixed and a targeted re-run is green); the train document lists what boarded, what did not and what was not run

## Deliverables
- release/2790-all, docs/changes/RELEASE-2790-TRAIN.md, the 2.79.0 release commit, tag and add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
