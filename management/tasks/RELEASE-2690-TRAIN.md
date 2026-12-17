# RELEASE-2690-TRAIN — RELEASE-2690-TRAIN - 2.69.0 (2.67.0 plus Tenant Relations phase 1A: CORE, WA, STRUCT, RESIDENTS, GATE, BOARD, PAGE, MSG, LINK, INBOX, PAY, ANDROID, FILE, PRIVACY, ANSWERS-A, ANSWERS-B; and AKUVOX-MEDIA-2700)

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
- **R-RELEASE-2690-TRAIN-1 / AT-RELEASE-2690-TRAIN-1:** The train cut from release/2670-all (5b6464cdf, later 2.67.0 at c75a1f33e merged in) passes ONE full release gate with targeted re-runs; the migrations stay contiguous (0243-0248 the module's six, renumbered from 0250-0255; 0249 PRIVACY; 0250 ANSWERS-A; 0251 ANSWERS-B); the lead tags and publishes it only after a green gate, and installs or restarts only with the owner's approval.

## Deliverables
- Branch release/2690-all (worktree C:\cloude\wt-train-2690, local branch train/2690-all), the row merges, the 2.67 merges, the migration renumbering, docs/changes/RELEASE-2690-TRAIN.md; the version bump to 2.69.0, the CHANGELOG section, the registry, the UI rebuild (www, www-public, www-resident) and the release gate; tag v2.69.0, main and addon after a green gate (standing approval); no install

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
