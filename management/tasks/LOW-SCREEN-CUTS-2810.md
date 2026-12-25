# LOW-SCREEN-CUTS-2810 — The card of a resident fits a low window, and the figures above it stay in one row

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** None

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
- **R-LOW-SCREEN-CUTS-2810-1 / AT-LOW-SCREEN-CUTS-2810-1:** At 1280x720, 1024x700 and 390x700 no line of the card is cut, with an ordinary card and with a card of every line, in Hebrew and English; The figures stand in one row without a cut word at every width that shows them; Nothing scrolls, and a high window looks as before

## Deliverables
- frontend/src/tenants/residents-card.ts
- frontend/src/tenants/residents-styles.ts
- frontend/src/customer-card/unit-strip.ts
- frontend/tests/evidence-tenants-residents-2690.spec.ts
- docs/changes/LOW-SCREEN-CUTS-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
