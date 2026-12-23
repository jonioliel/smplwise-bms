# RELEASE-2800-TRAIN — Release train 2.80.0: the bills in the residents' app, the role that keeps the customers, a turnover at an hour, and what is said before a bill is issued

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
- **R-RELEASE-2800-TRAIN-1 / AT-RELEASE-2800-TRAIN-1:** The boarding branches merge onto 2.79.0 as released (v2.79.0, 274dab673); the generated files are regenerated, never hand-merged; the migrations follow 0265 without a gap; the UI is rebuilt with the bundle budget enforced; a full runner gate is green (or its failures are fixed and a targeted re-run is green); the train document lists what boarded, what did not and what was not run

## Deliverables
- release/2800-all, docs/changes/RELEASE-2800-TRAIN.md, the 2.80.0 release commit, tag and add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
