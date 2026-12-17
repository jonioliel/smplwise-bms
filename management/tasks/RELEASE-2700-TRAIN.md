# RELEASE-2700-TRAIN — RELEASE-2700-TRAIN - 2.70.0 (2.69.0 plus TENANTS-MULTI-UNIT, FLAKES-2700, WISKEY-REFUSAL-HE and AKUVOX-MEDIA-NOMEDIA-2700)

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
- **R-RELEASE-2700-TRAIN-1 / AT-RELEASE-2700-TRAIN-1:** The train cut from release/2690-all (399bc5b1c, the published 2.69.0 at f6e398a47 merged in at 32e1e1dca) passes ONE full release gate with targeted re-runs; the migrations stay contiguous (0252 TENANTS-MULTI-UNIT's one new table, after 2.69's 0251); the lead tags and publishes it only after a green gate, and installs or restarts only with the owner's approval.

## Deliverables
- Branch release/2700-all (worktree C:\cloude\wt-train-2700, local branch train/2700-all), the four row merges, the train fixes, docs/changes/RELEASE-2700-TRAIN.md; the version bump to 2.70.0, the CHANGELOG section, the registry, the UI rebuild (www, www-public, www-resident) after the full gate's fixes and the release gate; tag v2.70.0, main and addon after a green gate (standing approval); no install

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
