# METER-TOTALS-2790 — One place on the server that adds the electricity meters: the same sum, its units, its difference and what is missing, on every screen and in the monthly report

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-CONTROL-SERVER-2780, METER-RESTORE-KEEP-2790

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
- **R-METER-TOTALS-2790-1 / AT-METER-TOTALS-2790-1:** One computation adds the meters of a building, and the control page, the home page, the meters page and the monthly report read it; The answer says what the main meter measured, what the units measured, the difference, and how many meters have no number; a paused meter is not counted as missing; When a main meter has no number for the period, the units behind it are in the sum and the answer says so; The older fields of the answers stay

## Deliverables
- smplwise_vms/backend/smplwise/wire/energy_totals.py
- docs/changes/METER-TOTALS-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
