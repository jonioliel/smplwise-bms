# METERS-RATIO-WORD-2790 — The transformer ratio of a meter has one name on every screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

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
- **R-METERS-RATIO-WORD-2790-1 / AT-METERS-RATIO-WORD-2790-1:** Every screen of the meters says the same word for the transformer ratio, in Hebrew and in English; No calculation changes

## Deliverables
- frontend/src/electricity/connect-words.ts
- frontend/src/electricity/meter-card.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
