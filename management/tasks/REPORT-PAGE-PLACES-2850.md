# REPORT-PAGE-PLACES-2850 — The public report page keeps its places free

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-REPORT-PAGE-PLACES-2850-1 / AT-REPORT-PAGE-PLACES-2850-1:** The public report page reads the words of a report before its photo, a report of danger is taken also when every place is full, and a photo of a second try joins the report

## Deliverables
- docs/changes/REPORT-PAGE-PLACES-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
