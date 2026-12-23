# TURNOVER-LOCK-REASON-2790 — A locked approval of a customer turnover says why on every screen size

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** CUSTOMER-TURNOVER-UI-2780, CUSTOMER-REVIEW-2790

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
- **R-TURNOVER-LOCK-REASON-2790-1 / AT-TURNOVER-LOCK-REASON-2790-1:** When something is missing and its confirmation is out of sight, the strip that says how many things are missing stands beside the approval and leads to it, on a phone, a tablet and a computer; No server, setting, permission or text changes

## Deliverables
- frontend/src/customer-card/turnover-dialog.ts
- frontend/tests/customer-approval-2790.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
