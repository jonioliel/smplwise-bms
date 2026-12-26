# DANGER-NEGATION-2812 — "full of" is not "no"

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-DANGER-NEGATION-2812-1 / AT-DANGER-NEGATION-2812-1:** A report such as "the office is full of smoke" (in Hebrew) is now recognised as danger and marked urgent. Until now the Hebrew word for "full" was read as "not". Such a report now rings too, also in the quiet hours, while it waits for approval.; "No power, smoke in the board" (in Hebrew) is marked urgent now too: a punctuation mark separates the "no" from the danger.; A second message of the same person, within ten minutes, is now read by itself as well: "no power", and then "smoke in the board", makes the waiting report urgent.; Without a punctuation mark, "no power smoke in the board" (in Hebrew) is still not marked urgent. On the other hand, "no fire, smoke or smell" is marked urgent and rings.

## Deliverables
- docs/changes/DANGER-NEGATION-2812.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
