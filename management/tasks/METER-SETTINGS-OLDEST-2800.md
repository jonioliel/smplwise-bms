# METER-SETTINGS-OLDEST-2800 — The first hour of each meter is read from the disk once

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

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
- **R-METER-SETTINGS-OLDEST-2800-1 / AT-METER-SETTINGS-OLDEST-2800-1:** The page of the data retention reads the old end of the hourly table once, and again only after a deletion or an import; The answers are the same as before

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_history.py
- docs/changes/METER-SETTINGS-OLDEST-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
