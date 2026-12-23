# CUSTOMER-ROLE-2800 — The built-in role "customer management": customers, matching, turnover, accounts and bills, for the whole installation

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-REVIEW-2790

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
- **R-CUSTOMER-ROLE-2800-1 / AT-CUSTOMER-ROLE-2800-1:** The role opens the routes of the table and no other; a new route is closed until it is decided; Nobody holds it after an update, and nobody else gets more or less than before; Paid, void, corrections, automatic issue, tariffs, meters, new residents and settings stay with whoever held them; It is given for the whole installation; less is refused with a sentence

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_rights.py
- docs/security/HA_IDENTITY_RBAC_HE.md
- docs/changes/CUSTOMER-ROLE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
