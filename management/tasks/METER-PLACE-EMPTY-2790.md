# METER-PLACE-EMPTY-2790 — An empty list of places of a meter says why and leads to the sites or the floors, with one click back

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METERS-EASY-CONNECT-2780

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
- **R-METER-PLACE-EMPTY-2790-1 / AT-METER-PLACE-EMPTY-2790-1:** Without a floor the dialog and the wizard say why and, for who may add one, open the right screen; With floors and without units they say where units are added, or that the module is off; One click leads back to the open meter, and the wizard keeps what was typed; Nothing scrolls on a desktop, a tablet and a phone, in Hebrew and in English

## Deliverables
- frontend/src/electricity/place-gap.ts
- frontend/src/shell/way-back.ts
- frontend/tests/meter-place-empty-2790.spec.ts
- docs/changes/METER-PLACE-EMPTY-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
