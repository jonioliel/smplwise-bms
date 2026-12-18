# TENANTS-PRIVACY-ON-BEHALF — Tenant Relations: a privacy request (a copy or erasure) recorded by the management on a resident's behalf - the operator's dialog with the attested channel, the notice to the resident, 'I did not ask for this', the erasure wait and the limits (the 2.71 train)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-PRIVACY-2690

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
- **R-TENANTS-PRIVACY-ON-BEHALF-1 / AT-TENANTS-PRIVACY-ON-BEHALF-1:** A holder of tenants.manage on the card's building records a resident's request for a copy or for erasure on the resident's behalf from the privacy tab (POST /tenants/privacy/requests {card_id, kind, attested: true, channel in_person / phone / written}; anything else 422); it is logged and audited with who, for whom, when, on_behalf, attested and channel; the management's list names the recorder (asked_by_name), the residents' page says only that the management made it (the gate never names staff); an open request of that kind is the answer (existing, nothing written); a request recorded in the management is carried out by another manager. Migration 0253 (hold_until, notice, withdrawn_why, whatsapp_at): an erasure recorded on the resident's behalf is not carried out before privacy.behalf_erase_wait_days (default 7, 0-30, a system key, fixed when recorded; 409 tenants_privacy_on_hold, an early attempt logged as privacy.erase_held); the resident is told on the residents' page and by WhatsApp (privacy.behalf_notice, a system key; the notice word kept, logged and shown to the management); 'I did not ask for this' (POST /api/privacy/not-requested, two steps) withdraws an open request recorded on their behalf; at most 3 records per card and kind in 30 days, none of that kind for 30 days after 'I did not ask', one WhatsApp notice per card in 24 hours; an open erasure recorded on a resident's behalf before 0253, or in a restored older archive, gets the default wait. Hebrew and English, no scrolling; the module stays off by default. Change note docs/changes/TENANTS-PRIVACY-ON-BEHALF.md.

## Deliverables
- Branch pilot/TENANTS-PRIVACY-ON-BEHALF-2710 (cut from release/2700-all at 27002cb01; round 1 b4ce7f99d, round 2 41f51faad, round 3 head 64347915a), migration 0253_tenants_privacy_behalf.sql, services/tenants/privacy.py, gate_privacy_data.py, gate_privacy.py, gate_app.py, settings_doc.py, activity.py, routers/tenants_privacy.py, wire/tenants_privacy.py and wire/tenants_resident.py; frontend tenants/privacy-behalf.ts, privacy-behalf-logic.ts, tenants-privacy.ts, the residents' page (section-privacy.ts, section-home.ts); docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11 and 14; tests/test_tenants_privacy_on_behalf_2710.py, frontend/tests/unit-tenants-privacy-behalf.spec.ts, evidence-tenants-privacy-behalf.spec.ts; change note docs/changes/TENANTS-PRIVACY-ON-BEHALF.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
