# RELEASE-2730-TRAIN — RELEASE-2730-TRAIN - 2.73.0 (2.72.0 plus the 2.73 rows that pass their runner entry check)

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
- **R-RELEASE-2730-TRAIN-1 / AT-RELEASE-2730-TRAIN-1:** The train cut from release/2720-all at 8449ef1a9 merges only branches with a green runner entry check, builds the UI (build:addon) and passes release_check before the first full gate run, then passes one full release gate (with targeted or full re-runs after fixes); the migrations are contiguous and downgrade-safe since v2.72.0; the train document lists every row, merge, conflict and NOT_RUN.

## Deliverables
- release/2730-all, docs/changes/RELEASE-2730-TRAIN.md, the 2.73.0 release commit, tag v2.73.0, main and the add-on branch

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
