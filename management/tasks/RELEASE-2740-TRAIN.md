# RELEASE-2740-TRAIN — Release train 2.74.0: the Tenant Relations 1B committee rows, the WisKey grants contract, the import template, parking, the cookie prefix and the sign-in replace gaps

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-RELEASE-2740-TRAIN-1 / AT-RELEASE-2740-TRAIN-1:** Every boarding branch has a green runner entry check; the branches merge onto the 2.73 head in dependency order (committee screen, step-up, committee mode, committee schedules); migrations are renumbered contiguous after 0255; the UI is rebuilt and release_check is ready; a full runner gate is green (or its failures fixed and a targeted re-run is green); the train document lists every row, merge, conflict and NOT_RUN.

## Deliverables
- release/2740-all, docs/changes/RELEASE-2740-TRAIN.md, the 2.74.0 release commit, tag and add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
