# TENANTS-IMPORT-TEMPLATE-2740 — Tenant Relations: a downloadable import template naming every column the resident and unit import accepts

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-TENANTS-IMPORT-TEMPLATE-2740-1 / AT-TENANTS-IMPORT-TEMPLATE-2740-1:** The import screen offers a template file to download (xlsx, and csv if the import takes it) whose header row names every accepted column in the screen's language (Hebrew or English), with one example line that the import itself accepts without an error; a test imports the template and fails if a column the importer accepts is missing from it or a template column is not accepted; the hint line points to the template. Target 2.74.

## Deliverables
- A branch on top of TENANTS-IMPORT-AREA-COLUMN-2730, the template, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
