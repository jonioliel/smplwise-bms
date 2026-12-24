# BILLS-PAGE-ACCESS-2800 — A bills page that is closed to a person closes the bills everywhere

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-CARD-2780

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
- **R-BILLS-PAGE-ACCESS-2800-1 / AT-BILLS-PAGE-ACCESS-2800-1:** Whoever has no access to the bills page sees no bill, no amount and no file of a bill on any screen, in a report or through the interface; The same for the water; Whoever has the access sees what was seen before; An independent reading of the permissions is closed before the row boards

## Deliverables
- docs/changes/CUSTOMER-RESTORE-ACCESS-2800.md
- smplwise_vms/backend/tests/test_customer_page_access_2800.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
