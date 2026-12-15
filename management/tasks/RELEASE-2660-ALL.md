# RELEASE-2660-ALL — RELEASE-2660-ALL - the release after the WisKey package (release/2650-all plus HARDEN, CLEAN-TEXT, TEXTS-FLAKES, REPORTS-ACCESS, REPORTS-SCOPE, WALL-FOLLOWUPS)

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
- Branch release/2660-all (worktree C:\cloude\wt-train-2660, local branch train/2660-all), the six merges and the registry; the version bump, the CHANGELOG section, the UI rebuild and the release gate come later; the gate, the tag and the publish are the lead's

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
