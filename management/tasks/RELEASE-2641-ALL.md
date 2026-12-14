# RELEASE-2641-ALL — RELEASE-2641-ALL - the 2.64.1 release (2.64.0 plus ALARM-FOLLOWUPS, REPORTS-FLAKES, HANDOVER-FIX, KIOSK-WALL, RECORDER-DOWN, PROOF-FIX)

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
- **R-RELEASE-2641-ALL-1 / AT-RELEASE-2641-ALL-1:** The 2.64.1 train (cut from the tag v2.64.0) passes ONE full release gate with targeted re-runs; the lead tags and publishes it only after a green gate, and installs or restarts only with the owner's approval.

## Deliverables
- Branch release/2641-all (worktree C:\cloude\wt-2640next, local branch train/2641-all), train merges, version bump 2.64.1, bilingual CHANGELOG section, train note docs/changes/RELEASE-2641-ALL.md, UI rebuild and the release gate on the runner; the gate, the tag and the publish are the lead's

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
