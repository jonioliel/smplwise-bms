# RELEASE-2631-ALL — RELEASE-2631-ALL - the 2.63.1 combined release (2.63.0 plus the 2.63.1 rows)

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
- **R-RELEASE-2631-ALL-1 / AT-RELEASE-2631-ALL-1:** The 2.63.1 train (cut from release/2630-all, the 2.63.0 train) passes ONE full release gate with targeted re-runs; it is tagged, pushed and installed only after the owner's approval (2.63.1 publishing is not approved).

## Deliverables
- Branch release/2631-all (worktree C:\cloude\smplwise-2631all), train merges, version bump 2.63.1, bilingual CHANGELOG section, train note docs/changes/RELEASE-2631-ALL.md, UI rebuild, pixel lane and the release gate on the runner; the tag and the publish are the lead's after the owner's approval

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
