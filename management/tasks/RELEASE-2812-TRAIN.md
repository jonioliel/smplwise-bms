# RELEASE-2812-TRAIN — Release 2.81.2: the train, its gate and its publish

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** release | **Hardware:** False

**Dependencies:** RELEASE-2811-TRAIN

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
- **R-RELEASE-2812-TRAIN-1 / AT-RELEASE-2812-TRAIN-1:** The gate is green in the scope that the train document names, or red and then green on what fell and on what the fixes touch; What is published is what was gated; The release notes are in Hebrew and in English

## Deliverables
- docs/changes/RELEASE-2812-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
