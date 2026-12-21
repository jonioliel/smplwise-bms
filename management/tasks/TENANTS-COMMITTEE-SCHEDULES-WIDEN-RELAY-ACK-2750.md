# TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750 — Committee schedules: widening the bound of an item that has a relay needs the relay acknowledgement

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750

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
- **R-TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750-1:** A patch that widens the bound of a committee item whose schedule has a relay is refused 422 tenants_committee_relay_ack unless the request carries relay_ack; the acknowledgement is written into the committee.item_changed log row with who and when; the management board's bound dialog shows the same check box as the exposure (Hebrew and English words through the catalog) and sends it; backend tests, board unit and evidence specs, change note. Must land before the feature is switched on in a building

## Deliverables
- the item patch route and service (routers/tenants_committee_items.py, services/committee_schedules.py), the management board's bound dialog, their tests; docs/changes/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
