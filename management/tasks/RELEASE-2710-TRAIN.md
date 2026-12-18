# RELEASE-2710-TRAIN — RELEASE-2710-TRAIN - 2.71.0 (2.70.0 plus GATE-BUILD-RESIDENT, DOOR-AUTOMATION-SHARD-DB-FLAKE, ACCESS-CENTER-UNAVAILABLE-TYPE and TENANTS-PRIVACY-ON-BEHALF)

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
- **R-RELEASE-2710-TRAIN-1 / AT-RELEASE-2710-TRAIN-1:** The train cut from release/2700-all at 572da9e2e (the published 2.70.0, tag v2.70.0) passes ONE full release gate with targeted re-runs, run by an engine installed from the train's commit (GATE-BUILD-RESIDENT changes a strict engine file); the migrations stay contiguous (0253 TENANTS-PRIVACY-ON-BEHALF, after 2.70's 0252); the residents' page stays inside its 43,008-byte budget (not raised); the lead tags and publishes it only after a green gate, and installs or restarts only with the owner's approval.

## Deliverables
- Branch release/2710-all (worktree C:\cloude\wt-train-2710, local branch train/2710-all), the three branch merges, the train fixes, docs/changes/RELEASE-2710-TRAIN.md; the version bump to 2.71.0, the CHANGELOG section, the registry, the UI rebuild (build:addon: www, www-public, www-resident) after the full gate's fixes and the release gate; tag v2.71.0, main and addon after a green gate (standing approval); no install

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
