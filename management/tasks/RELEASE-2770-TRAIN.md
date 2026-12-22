# RELEASE-2770-TRAIN — Release train 2.77.0: page access and recorder access on the server and the screens, a picture or live video on the station cards, the resident key's public fingerprint

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-RELEASE-2770-TRAIN-1 / AT-RELEASE-2770-TRAIN-1:** The boarding branches merge onto 2.76.0 as published (v2.76.0, 1c6492407); the generated files are regenerated, never hand-merged; one migration, 0260; the UI is rebuilt with the bundle budget enforced; a full runner gate is green (or its failures fixed and a targeted re-run is green); the train document lists every row, merge, conflict and NOT_RUN.

## Deliverables
- release/2770-all, docs/changes/RELEASE-2770-TRAIN.md, the 2.77.0 release commit, tag and add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
