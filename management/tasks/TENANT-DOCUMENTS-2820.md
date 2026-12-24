# TENANT-DOCUMENTS-2820 — Documents for residents: upload, versions, audience, a dated confirmation of reading, reminders (server)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** IN_PROGRESS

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
- **R-TENANT-DOCUMENTS-2820-1 / AT-TENANT-DOCUMENTS-2820-1:** A resident sees only the published documents whose audience he is in now, as page pictures; opening and the dated confirmation are apart; a new version may ask to read again; a reminder goes only to whoever did not read; files are judged by their content, travel in a backup and are checked again after a restore

## Deliverables
- smplwise_vms/backend/smplwise/services/tenants/documents.py
- smplwise_vms/backend/smplwise/services/tenants/document_files.py
- smplwise_vms/backend/smplwise/services/tenants/gate_documents.py
- smplwise_vms/backend/smplwise/routers/tenants_documents.py
- docs/changes/TENANT-DOCUMENTS-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
