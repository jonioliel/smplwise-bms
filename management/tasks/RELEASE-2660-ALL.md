# RELEASE-2660-ALL — RELEASE-2660-ALL - 2.66.0 (release/2650-all plus HARDEN, CLEAN-TEXT, TEXTS-FLAKES, REPORTS-ACCESS, REPORTS-SCOPE, WALL-FOLLOWUPS, GATE-REDS)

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
- **R-RELEASE-2660-ALL-1 / AT-RELEASE-2660-ALL-1:** The train cut from release/2650-all (55b59b514) passes ONE full release gate with targeted re-runs; the lead tags and publishes it only after a green gate, and installs or restarts only with the owner's approval.

## Deliverables
- Branch release/2660-all (worktree C:\cloude\wt-release-2660, local branch rel/2660; before 15.12 evening C:\cloude\wt-train-2660, train/2660-all), the seven merges, the registry, the version bump to 2.66.0, the CHANGELOG section, the UI rebuild, the release gate; tag v2.66.0, main and addon after a green gate (standing approval); no install

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
