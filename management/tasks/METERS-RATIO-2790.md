# METERS-RATIO-2790 — The transformer ratio of a meter: one word, a correction from a date on, and the number that is written on the meter

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** METERS-EASY-CONNECT-2780, METER-RESTORE-KEEP-2790, METER-SETTINGS-2790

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
- **R-METERS-RATIO-2790-1 / AT-METERS-RATIO-2790-1:** A ratio that was typed wrong is corrected from a date on, and what changes is shown before it is saved; An issued bill never changes; a date inside its period is refused with the first day that is possible, and drafts are computed again; A replacement asks for the ratio of the new meter; A bill of a meter with a ratio also says the number written on the meter; the bill of any other meter is the same to the letter; A counter life that ended before there were ratios is not multiplied by the ratio of the meter of today; A water meter says its floor and unit wherever an electricity meter does; Its migration takes the next free number after the ones of 2.79

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_ratio.py
- docs/changes/METERS-RATIO-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
