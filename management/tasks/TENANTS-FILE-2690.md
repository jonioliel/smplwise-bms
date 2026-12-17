# TENANTS-FILE-2690 — Tenant Relations: the resident file and the apartment file - six parts, history, logged reveal, export

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-RESIDENTS-2690, TENANTS-MSG-2690, TENANTS-INBOX-2690, TENANTS-PAY-2690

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
- **R-TENANTS-FILE-2690-1 / AT-TENANTS-FILE-2690-1:** The file opens from the card and from the unit: details with the change history (who, when, from -> to), inquiries and tickets (tickets read from the tickets module; inquiries only while it is off), access (empty state until the door phase; the hidden-value 'show' mechanism with its log row), payments, messages with delivery and read per the setting, and the activity log in both directions with filters. The apartment file shows all the unit's residents. Every reveal and export is in the activity log and the audit log; the committee sees exactly what the settings allow; long lists page without scrolling; export to a file. No migration. Design: docs/changes/CR-TENANTS-2690.md. Change note docs/changes/TENANTS-FILE-2690.md.

## Deliverables
- Branch pilot/TENANTS-FILE-2690, change note docs/changes/TENANTS-FILE-2690.md, tests/test_tenants_file_2690.py, frontend/tests/evidence-tenants-file-2690.spec.ts; areas: services/tenants/file.py, routers/tenants_file.py, wire/tenants_file.py, frontend src/tenants/tenants-file.ts; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
