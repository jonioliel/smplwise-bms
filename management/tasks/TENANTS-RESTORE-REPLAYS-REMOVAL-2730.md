# TENANTS-RESTORE-REPLAYS-REMOVAL-2730 — Restoring a backup taken before a resident left brings the departed resident back as active (replace mode)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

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
- **R-TENANTS-RESTORE-REPLAYS-REMOVAL-2730-1 / AT-TENANTS-RESTORE-REPLAYS-REMOVAL-2730-1:** After a restore, every live card that the merged activity log says was removed is removed again with its original removal time, and the restore answer reports the count, as is already done for erasures and purges. Red test first. Target 2.73.

## Deliverables
- A branch of its own, red tests, the fix, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
