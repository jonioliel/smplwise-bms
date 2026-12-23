# TURNOVER-SEAL-2790 — Every day of a meter is billed to one customer, also around a turnover

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-TURNOVER-SEAL-2790-1 / AT-TURNOVER-SEAL-2790-1:** Every day of a meter is billed to one customer; A draft over days after the last day stops a turnover until a person deletes it; Days without a bill are said before a turnover is saved; An account with days of its customer does not pass to another customer by editing it, and the sentence names a way that works

## Deliverables
- smplwise_vms/backend/smplwise/services/account_span.py
- docs/changes/CUSTOMER-TURNOVER-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
