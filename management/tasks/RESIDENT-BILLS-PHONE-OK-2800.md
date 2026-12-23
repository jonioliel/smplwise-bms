# RESIDENT-BILLS-PHONE-OK-2800 — The bills of the days before a new number on a resident's card: the office confirms, or they open after a week (server)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-2790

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
- **R-RESIDENT-BILLS-PHONE-OK-2800-1 / AT-RESIDENT-BILLS-PHONE-OK-2800-1:** The bills of the days before a new number are closed to it until the office confirms the same resident, or after a week when the system administrator set it so; Whoever wrote the number never confirms it; it may be taken back, and neither a restore nor the next number brings it back

## Deliverables
- smplwise_vms/backend/smplwise/services/tenants/new_number.py
- smplwise_vms/backend/smplwise/routers/resident_bills.py
- docs/changes/RESIDENT-BILLS-PHONE-OK-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
