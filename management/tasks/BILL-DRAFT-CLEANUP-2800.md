# BILL-DRAFT-CLEANUP-2800 — The monthly cleaning of drafts leaves no day of an account without a bill

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-TURNOVER-2780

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
- **R-BILL-DRAFT-CLEANUP-2800-1 / AT-BILL-DRAFT-CLEANUP-2800-1:** After the cleaning every day of the period of an open account is in a bill or in a draft, or the account names it until somebody makes a draft or says why no bill is needed; A draft of a correction whose first bill was cancelled is covered by a test that fails before the change; The change record says which versions it concerns

## Deliverables
- docs/changes/BILL-DRAFT-CLEANUP-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
