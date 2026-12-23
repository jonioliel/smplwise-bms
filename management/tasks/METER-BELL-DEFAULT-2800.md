# METER-BELL-DEFAULT-2800 — The bell message about a meter that does not report is on from the start for a system administrator

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-SETTINGS-2790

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
- **R-METER-BELL-DEFAULT-2800-1 / AT-METER-BELL-DEFAULT-2800-1:** A system administrator receives the bell message about a meter that does not report without setting anything; It can be switched off in the settings, and stays off after an update; A choice that was made before the update does not change; Nobody else receives it by default

## Deliverables
- docs/changes/METER-BELL-DEFAULT-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
