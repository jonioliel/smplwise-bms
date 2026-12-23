# METER-NOW-FIT-2790 — Every value of a meter can be read on its first screen: a laptop with an alert, a tablet in English

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METER-CONTROL-2780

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
- **R-METER-NOW-FIT-2790-1 / AT-METER-NOW-FIT-2790-1:** At 1366 x 768 the frequency and both counters of a meter with an alert are in their card, in Hebrew and in English; At 768 x 1024 in English no word covers a value of a phase; At 1440 x 900, 1920 x 1080 and on a phone nothing changes

## Deliverables
- frontend/src/meter-control/meter-now.ts
- frontend/tests/unit-meter-now-fit-2790.spec.ts
- docs/changes/METER-NOW-FIT-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
