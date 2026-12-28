# CALL-ON-WALL-KIOSK-2830 — A call from a door station on a wall display and on the kiosk page, a setting of each screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TALK-OUT-THEN-RING-2820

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
- **R-CALL-ON-WALL-KIOSK-2830-1 / AT-CALL-ON-WALL-KIOSK-2830-1:** No screen shows a call until it is switched on; A screen shows the entrance and the time, and nothing on it can be pressed; The picture is shown only where it was switched on; The state of the system on the kiosk stays in sight during a call

## Deliverables
- smplwise_vms/backend/smplwise/services/intercom_call_screens.py
- frontend/src/screens/system-call-screens.ts
- frontend/src/components/sw-incoming-call.ts
- docs/changes/CALL-ON-WALL-KIOSK-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
