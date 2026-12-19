# RELEASE-2720-TRAIN — RELEASE-2720-TRAIN - 2.72.0 (2.71.0 plus the 2.72 rows that pass their runner entry check)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-RELEASE-2720-TRAIN-1 / AT-RELEASE-2720-TRAIN-1:** The train cut from v2.71.0 at 57d805184 merges only branches with a green runner entry check, builds the UI (build:addon) and passes release_check BEFORE the first full gate run, then passes ONE full release gate with targeted re-runs; the migrations stay contiguous; version 2.72.0, CHANGELOG, registry, tag v2.72.0, main and addon after a green gate (standing approval); no install.

## Deliverables
- Branch release/2720-all (worktree C:\cloude\wt-train-2720, local branch train/2720-all), the branch merges, the train fixes, docs/changes/RELEASE-2720-TRAIN.md, the version bump, the UI rebuild before r1, the release gate, the publish

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
