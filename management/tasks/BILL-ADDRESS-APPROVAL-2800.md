# BILL-ADDRESS-APPROVAL-2800 — A new telephone or mail for the bills waits for approval when whoever wrote it has no permission for bills

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** CUSTOMER-FIXUPS-2790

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
- **R-BILL-ADDRESS-APPROVAL-2800-1 / AT-BILL-ADDRESS-APPROVAL-2800-1:** A change of the telephone or the mail that receives bills, by a person without a permission for bills, is kept as a request; Until a person with the permission approves it the bills go to the address before it, and the screen says so to both; An approval and a refusal are written in the audit log; Whoever has the permission changes it at once, as before

## Deliverables
- docs/changes/BILL-ADDRESS-APPROVAL-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
