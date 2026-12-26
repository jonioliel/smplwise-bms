# UNIT-STRIP-ONE-FRAME-2820 — The line of the customer is measured before it is painted, and the unit of a link opens alone

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** UNIT-STRIP-RESTLESS-2810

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
- **R-UNIT-STRIP-ONE-FRAME-2820-1 / AT-UNIT-STRIP-ONE-FRAME-2820-1:** No painted frame of a unit that is opened has a cut card, or a line that opened and closed again; After a change of the width the line is as in a unit that is opened at that width; An error under the card is counted in its height; An address that names a unit opens that unit alone, and reads it once

## Deliverables
- frontend/src/customer-card/unit-strip.ts
- frontend/src/tenants/tenants-residents.ts
- frontend/tests/customer-strip-one-frame-2820.spec.ts
- docs/changes/UNIT-STRIP-ONE-FRAME-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
