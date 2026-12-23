# NAV-SHIFT-FONT-2800 — The tab row marks the page that is open; the titles of the pages without a web font keep one typeface

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SHIFT-HANDOVER-2640, TENANTS-PAGE-2690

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
- **R-NAV-SHIFT-FONT-2800-1 / AT-NAV-SHIFT-FONT-2800-1:** Every tab of every area is the marked one at its own address, below it and with a query, and the path line names the same page; The bare address of an area marks the page that opens there; A tab that joins a row is marked without a change in the function that marks; In the residents' app and on the public pages no text is heavier than bold, and on Windows one typeface draws every Hebrew word; No font file is added

## Deliverables
- frontend/src/shell/nav.ts
- frontend/src/resident/styles.css
- frontend/src/public-ticket/styles.css
- docs/changes/NAV-SHIFT-FONT-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
