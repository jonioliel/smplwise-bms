# CUSTOMER-ROLE-2800 — A built-in role for managing customers: the residents, the electricity and the water of the same people

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-CUSTOMER-ROLE-2800-1 / AT-CUSTOMER-ROLE-2800-1:** Whoever has the built-in role can match customers, turn over a unit and issue bills, in electricity and in water; The role holds what these actions ask for and nothing else, and it is given for a site or a building like the other roles; No existing role and no person gets or loses a permission in the update; An independent reading of the permissions is closed before the row boards

## Deliverables
- docs/user-guide/he/81-roles_HE.md
- docs/changes/CUSTOMER-ROLE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
