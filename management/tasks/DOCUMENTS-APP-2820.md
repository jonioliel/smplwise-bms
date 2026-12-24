# DOCUMENTS-APP-2820 — The building's documents in the residents' app: a card for what waits, the pages as pictures, a dated confirmation

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** IN_PROGRESS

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
- **R-DOCUMENTS-APP-2820-1 / AT-DOCUMENTS-APP-2820-1:** A resident finds a document that waits on home and all of them under Building documents, without a tab; opening is not reading, and 'I have read it' is said only after the gate has answered; a new version, a removed document, no connection and pages that are not ready each have their own words; nothing of a document is saved on the phone

## Deliverables
- frontend/src/resident/section-documents.ts
- frontend/src/resident/documents.ts
- docs/changes/DOCUMENTS-APP-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
