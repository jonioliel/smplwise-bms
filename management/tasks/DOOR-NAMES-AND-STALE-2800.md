# DOOR-NAMES-AND-STALE-2800 — A door opens over a live connection only; every door has one name on every screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** ANNOUNCE-TARGET-2790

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
- **R-DOOR-NAMES-AND-STALE-2800-1 / AT-DOOR-NAMES-AND-STALE-2800-1:** A door opens only over a live WisKey connection and with the copy of the stations, by one rule for both transports and every caller; otherwise nothing is signed or sent, and the attempt and its outcome are audited; A call on the home screen offers only the doors its station can open; The doors of a guest invitation are told apart; A numbered door is 'lock N' on every screen and in every language; A long station name can be read whole; After a choice in the actions menu of a person the focus stays in the dialog

## Deliverables
- smplwise_vms/backend/smplwise/routers/access_control_door.py
- smplwise_vms/backend/smplwise/services/intercom_sync.py
- smplwise_vms/backend/smplwise/services/home_v3.py
- frontend/src/access-control/door-question.ts
- frontend/src/components/incoming-call-logic.ts
- frontend/src/components/sw-dialog.ts
- docs/changes/DOOR-NAMES-AND-STALE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
