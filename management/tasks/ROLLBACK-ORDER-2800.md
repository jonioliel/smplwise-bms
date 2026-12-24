# ROLLBACK-ORDER-2800 — Going back to the previous version: restore the copy first, and install the previous version after it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METERS-RATIO-2790, PRE-UPGRADE-COPY-2800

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
- **R-ROLLBACK-ORDER-2800-1 / AT-ROLLBACK-ORDER-2800-1:** The screen after a failed update, the page of the backups, the guides and the runbook say: the backup of the home system first; without one, the copy from before the update is restored in the version that runs, and only then is the previous version installed; when the new version does not start, the previous one is installed and the same copy is restored in it at once; both languages say the same

## Deliverables
- frontend/src/api/system-update-runs.ts
- docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md
- docs/changes/ROLLBACK-ORDER-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
