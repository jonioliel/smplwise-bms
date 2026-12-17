# TENANTS-LINK-2690 — Tenant Relations: the app link - per-building link, send to one or many, printed sheet, download page, release offer

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-GATE-2690, TENANTS-WA-2690, TENANTS-RESIDENTS-2690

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
- **R-TENANTS-LINK-2690-1 / AT-TENANTS-LINK-2690-1:** Migration 0248 (the change request's 0255). One link per building that names the building and nothing else; replacing it ends the old one at once; send from a card or to everybody without a paired phone by building, floor or unit, with a preview of who gets it, who got it and did not install, and who cannot get it; a printable sheet with the same link as a code to scan; the card states 'link not sent / link sent / paired'. The download page detects the phone: Android gets the download and the honest one-time steps, iPhone continues to the page. The package is offered only when its sidecar validates, the application id is the residents' one and it is release-signed; the release offer carries version, size and SHA-256. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-LINK-2690.md.

## Deliverables
- Branch pilot/TENANTS-LINK-2690, change note docs/changes/TENANTS-LINK-2690.md, tests/test_tenants_link_2690.py, frontend/tests/evidence-tenants-invite-2690.spec.ts; areas: migrations/0248_tenants_link.sql (the row branch's 0255), services/tenants/link_send.py, app_release.py, gate_download.py, routers/tenants_link.py, frontend src/tenants/tenants-invite.ts, src/resident/download-page.ts; migration 0248 (the change request's 0255)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
