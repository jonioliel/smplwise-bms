# TENANTS-PAGE-2690 — Tenant Relations: the residents' page - own bundle, pairing screens, home frame, settings, offline, both languages

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-GATE-2690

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
- **R-TENANTS-PAGE-2690-1 / AT-TENANTS-PAGE-2690-1:** A separate entry built to its own output folder and served only by the gate; neither bundle contains the other's modules (repository test). First opening with the building's name and one field, the code screen that continues by itself, home, settings (consent, language, my phones, sign out), the update card, 'offline - showing what was saved'; a switched-off feature has no tab; at most five tabs; Hebrew and English; phone-sized layouts with safe areas. A section registry lets the messages, inquiries and payments rows add their screens. No migration. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-PAGE-2690.md.

## Deliverables
- Branch pilot/TENANTS-PAGE-2690, change note docs/changes/TENANTS-PAGE-2690.md, frontend/tests/unit-resident-2690.spec.ts, frontend/tests/evidence-resident-2690.spec.ts, the bundle-separation repository test; areas: frontend/resident.html, frontend/src/resident/, build entry and output folder; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
