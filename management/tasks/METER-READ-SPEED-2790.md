# METER-READ-SPEED-2790 — The meters page and the control page read the consumption of all their meters at once

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-CONTROL-SERVER-2780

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
- **R-METER-READ-SPEED-2790-1 / AT-METER-READ-SPEED-2790-1:** With 107 meters and a month of readings GET /energy/meters and GET /energy/control take at most half of the time of 2.78, and every consumption and bill is the same

## Deliverables
- docs/changes/METER-READ-SPEED-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
