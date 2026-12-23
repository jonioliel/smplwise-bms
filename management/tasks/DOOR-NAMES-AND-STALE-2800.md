# DOOR-NAMES-AND-STALE-2800 — One word for a numbered door on every screen, and the doors of a guest invitation told apart

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-DOOR-NAMES-AND-STALE-2800-1 / AT-DOOR-NAMES-AND-STALE-2800-1:** A door without a name is "lock N" on every screen, in every language and in the texts of the server; A call on the home screen offers only the doors its station can open; Two doors of a guest invitation never read the same; The page of a station shows its whole name; After a choice in the actions menu of a person the focus stays in the dialog

## Deliverables
- frontend/src/access-control/door-question.ts
- smplwise_vms/backend/smplwise/services/home_v3.py
- docs/changes/DOOR-NAMES-AND-STALE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
