# TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 — Committee schedules: exposing a value on a relay schedule needs a server-side acknowledgement that is logged

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** None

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
- **R-TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750-1:** The expose route refuses (422) a schedule that includes a relay unless the request carries the relay acknowledgement; the acknowledgement is written to the exposure log with who and when; the management board sends it from its existing checkbox; tests; change note

## Deliverables
- the expose route in smplwise/routers/tenants_committee_items.py and its service, the board's request, their tests; docs/changes/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
