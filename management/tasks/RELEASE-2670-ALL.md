# RELEASE-2670-ALL — RELEASE-2670-ALL - the version after 2.66 (2.66.0 plus SUPPORT-WINDOW, SHIFT-AUTO, EVIDENCE-LINK, REPORT-MORE, COUNT-NOUNS, ALARM-STATS, INCIDENTS-SCOPE-LIMIT, SHIFT-SCOPE-LIMIT, WALL-MORE)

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
- **R-RELEASE-2670-ALL-1 / AT-RELEASE-2670-ALL-1:** The train cut from release/2660-all (2b7c36ac1, later 2.66.0 at 2694ab969 merged in) passes ONE full release gate with targeted re-runs; the migrations stay contiguous (0240 EVIDENCE-LINK, renumbered from 0243; 0241 SUPPORT-WINDOW; 0242 SHIFT-AUTO; the other rows have none); the lead tags and publishes it only after a green gate, and installs or restarts only with the owner's approval.

## Deliverables
- Branch release/2670-all (worktree C:\cloude\wt-train-2670, local branch train/2670-all), the nine row merges and the 2.66.0 merge, the migration renumbering, the registry and docs/changes/RELEASE-2670-ALL.md; the version bump, the CHANGELOG section, the UI rebuild and the release gate come later; the gate, the tag and the publish are the lead's

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
