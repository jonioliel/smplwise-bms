# RELEASE-2750-TRAIN — Release train 2.75.0: the structure screen on phones and tablets, the lobby poster with the join QR code, the residents' page in Arabic and Russian, the committee's building picker, photos and schedules on the phone, the number-change clock, eslint over the tests and the gate engine's recycle, memory and pool changes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** DONE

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
- **R-RELEASE-2750-TRAIN-1 / AT-RELEASE-2750-TRAIN-1:** Every boarding branch has a green runner entry check; the branches merge onto 2.74.0 as published (origin/main 101fc2330) in the lead's order, with the generated files regenerated, never hand-merged; migrations stay contiguous (0259 after 2.74's 0258); the UI is rebuilt with the bundle budget enforced; a full runner gate is green (or its failures fixed and a targeted re-run is green); the train document lists every row, merge, conflict and NOT_RUN.

## Deliverables
- release/2750-all, docs/changes/RELEASE-2750-TRAIN.md, the 2.75.0 release commit, tag and add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
