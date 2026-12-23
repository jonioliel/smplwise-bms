# METER-SETTINGS-2790 — One time until a meter is not reporting, a time of its own for a meter, and how long the electricity data is kept with what a shorter time deletes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METER-CONTROL-2780, METER-CONTROL-SERVER-2780, HISTORY-SIZE-2790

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
- **R-METER-SETTINGS-2790-1 / AT-METER-SETTINGS-2790-1:** Without a change every meter is judged as before; The list, the control page, the measurements, the alert and the bill use one time, and the meter's own time when it has one; A shorter time names the date before which it deletes and asks before it is saved; The size is estimated by the number of the meters, beside the free space and what the main database keeps

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_meters.py
- frontend/src/screens/electricity/settings-retention.ts
- frontend/src/screens/electricity/settings-alerts.ts
- frontend/src/electricity/silent-dialog.ts
- docs/user-guide/he/53-meter-control_HE.md
- docs/changes/METER-SETTINGS-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
