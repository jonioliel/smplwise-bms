# CAMERA-DENY-SESSIONS-2800 — Each list of the live and the playback sessions of a camera is checked by its own permission

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** CAMERA-DENY-REST-2790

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
- **R-CAMERA-DENY-SESSIONS-2800-1 / AT-CAMERA-DENY-SESSIONS-2800-1:** A person whose recordings permission of a camera is denied still sees the list of its live sessions, when the live permission is open; A list whose own permission is denied stays closed

## Deliverables
- docs/changes/CAMERA-DENY-SESSIONS-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
