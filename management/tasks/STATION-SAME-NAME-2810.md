# STATION-SAME-NAME-2810 — Two stations of one name say their building, and the settings ask for another name where it does not help

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** DOOR-NAMES-AND-STALE-2800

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
- **R-STATION-SAME-NAME-2810-1 / AT-STATION-SAME-NAME-2810-1:** Two stations of one name are shown with their building wherever a station is named; A name that is the only one stays as it is; The building of a long name is not cut on the stations screen; Names that stay alike are listed where the stations are placed, with what to do

## Deliverables
- smplwise_vms/backend/smplwise/services/station_names.py
- smplwise_vms/backend/smplwise/services/intercom_sync.py
- frontend/src/screens/system-doors.ts
- frontend/src/screens/wiskey-stations-css.ts
- docs/changes/STATION-SAME-NAME-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
