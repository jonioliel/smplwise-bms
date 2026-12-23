# METER-RESTORE-KEEP-2790 — A backup from before the meter page keeps the tree, the places, the measurements and the ratios of the meters

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-CONTROL-SERVER-2780, METERS-EASY-CONNECT-2780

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
- **R-METER-RESTORE-KEEP-2790-1 / AT-METER-RESTORE-KEEP-2790-1:** Restoring a backup of 2.77 or older keeps, for a meter that is in it, the tree, the main mark, the floor and the unit, the measurements and the alerts; The transformer ratio and the measurements stay only while the meter of the backup reads the same source; a meter that was replaced since does not lend its ratio; A backup of 2.78 and later replaces these tables as before, and a merge changes nothing that is there

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_backup.py
- smplwise_vms/backend/smplwise/services/backup.py
- docs/changes/METER-RESTORE-KEEP-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
