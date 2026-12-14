# SITE-HANDOVER-2640 — Site handover report (one-click PDF) and equipment register (2.64 row)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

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
- **R-SITE-HANDOVER-2640-1 / AT-SITE-HANDOVER-2640-1:** An authorised user (new permission reports.handover: site_admin, system_admin) downloads ONE site handover PDF (installer's or customer's copy, Hebrew or English): site and date, every recorder and enabled camera with a current picture (only cameras the caller may watch live; stale pictures refreshed through the snapshot route's path within a time budget, offline cameras not asked), name, floor / room, stream settings, retention measured or configured, model / firmware where known, online state, the readiness score with its checks, open issues, the equipment register and installer / customer signature lines; serial numbers only when the copy's setting allows (installer on, customer off by default), recorder network addresses only with a setting (default off), no MAC stored or printed; the PDF is audited without private values. The equipment register (migration 0234, guarded for both upgrade orders) records install date, warranty end, supplier / invoice note and the serial per recorder, camera and intercom station - the serial Arx reads from the device on its read-only discovery path, kept with its read time (owner decision 2026-12-12, CR-024 section 7.4: Hikvision recorder and channel cameras, Provision-ISR recorder), or a typed one that overrides it, the screen saying which is in use; the serial is never logged or audited; editing needs system.configure and is audited without the serial's value; a warranty ending within a configurable number of days raises an orange health warning. Every page of the PDF carries a band with the SmplWise logo, the site name and the date, and "page X of Y"; a camera block and the signature block are never split across pages. Every behaviour is a handover.* setting. Scope: docs/changes/SITE-HANDOVER-2640.md; target 2.64.

## Deliverables
- Branch pilot/SITE-HANDOVER-2640, change note docs/changes/SITE-HANDOVER-2640.md, services/site_handover*.py, services/equipment_register.py, routers/site_handover.py, migration 0234, screens/system-handover.ts, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
