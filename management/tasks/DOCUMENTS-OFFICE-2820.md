# DOCUMENTS-OFFICE-2820 — Documents for residents, the office's screen: list, who read and who did not, reminder, upload, versions, delete and undo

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
- **R-DOCUMENTS-OFFICE-2820-1 / AT-DOCUMENTS-OFFICE-2820-1:** Whoever may publish uploads a file, sees its conversion and a clear reason when it is refused, chooses who sees it and publishes after the server's count; the screen tells who read by the setting of the messages and reminds only the others; a new version says what changed and may ask to read again; a deletion can be undone; nothing scrolls

## Deliverables
- frontend/src/tenants/tenants-documents.ts
- frontend/src/tenants/tenants-document-form.ts
- frontend/src/tenants/tenants-document-viewer.ts
- frontend/src/api/tenants-documents.ts
- docs/changes/DOCUMENTS-OFFICE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
