# TENANTS-PRIVACY-2690 — Tenant Relations: consent question, opt-out, retention pass, purge, 'my data' export and erasure, backup rules

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-GATE-2690, TENANTS-PAGE-2690, TENANTS-MSG-2690, TENANTS-INBOX-2690, TENANTS-PAY-2690

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "balanced",
  "review": "deep",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-PRIVACY-2690-1 / AT-TENANTS-PRIVACY-2690-1:** Migration 0249 (the change request's 0256). The WhatsApp consent question appears once after the first sign-in and is stored with its time, way and notice version; an opt-out (app, management, or the agreed word on WhatsApp - inbound can only withdraw) stops WhatsApp before the next send; the retention pass deletes exactly what is due for every table of the module; a resident who left is purged after the period and old rows show 'former resident'; a copy of 'everything about me' contains only that person's data from an allow-list of columns; erasure keeps the building's records without the person's details; a project backup carries the lists and never a pairing, and a restore leaves every phone to pair again. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-PRIVACY-2690.md.

## Deliverables
- Branch pilot/TENANTS-PRIVACY-2690, change note docs/changes/TENANTS-PRIVACY-2690.md, tests/test_tenants_privacy_2690.py; areas: migrations/0249_tenants_privacy.sql (the change request's 0256; made on the train's numbering), services/tenants/privacy.py, retention.py, gate_privacy.py, janitor registration, routers/tenants_privacy.py, consent screen of the page, inbound opt-out hook; migration 0249 (the change request's 0256)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
