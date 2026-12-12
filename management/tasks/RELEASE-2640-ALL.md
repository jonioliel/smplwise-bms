# RELEASE-2640-ALL — RELEASE-2640-ALL - the 2.64.0 release (2.63.2 plus HA-2701-READY, SETTINGS-SPLIT, RECORDING-PROOF, SITE-HANDOVER)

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
- **R-RELEASE-2640-ALL-1 / AT-RELEASE-2640-ALL-1:** The 2.64.0 train (cut from release/2632-all, the 2.63.2 train) passes ONE full release gate with targeted re-runs; it is tagged, pushed and installed only after the owner's approval (2.64.0 publishing is not approved).

## Deliverables
- Branch release/2640-all (worktree C:\cloude\smplwise-2640all), train merges, migration renumbering (SITE-HANDOVER 0234 -> 0235), version bump 2.64.0, bilingual CHANGELOG section, train note docs/changes/RELEASE-2640-ALL.md, UI rebuild and the release gate on the runner; the tag and the publish are the lead's after the owner's approval

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.

## Blocker
SITE-HANDOVER-2640's settings column row (#/system/handover) breaks the 8-row headroom of owner decision 402 (SETTINGS-NAV-ROOM-2610): unit-settings-index.spec.ts:99 and layout-settings-nav-fit-402.spec.ts:83 at 1440x900 fail; where the row goes is the lead's / owner's choice (docs/changes/RELEASE-2640-ALL.md section 4.3).
