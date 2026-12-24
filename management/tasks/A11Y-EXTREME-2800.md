# A11Y-EXTREME-2800 — The card of a customer, the turnover and the meter pages with the data of real installations

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** CUSTOMER-REVIEW-2790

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
- **R-A11Y-EXTREME-2800-1 / AT-A11Y-EXTREME-2800-1:** Names, days and figures of a turnover with several meters do not lie on each other at 360, 390, 768, 1024 and 1366; The number of the places, the names and the lists of a customer of 17 places are whole; On a phone all the alerts can be reached after one kind was chosen; The keyboard keeps its place in the meter pages and in the wizard, and a screen reader is told what each field, chart and pager is

## Deliverables
- frontend/src/customer-card/*
- frontend/src/meter-control/*
- frontend/src/electricity/connect-wizard.ts
- docs/changes/A11Y-EXTREME-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
