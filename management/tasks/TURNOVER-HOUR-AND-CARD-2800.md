# TURNOVER-HOUR-AND-CARD-2800 — A turnover that is recorded days later has a reading of a day and an hour, and whoever enters gets a resident card

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** CUSTOMER-TURNOVER-2780, CUSTOMER-TURNOVER-UI-2780, TURNOVER-SEAL-2790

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
- **R-TURNOVER-HOUR-AND-CARD-2800-1 / AT-TURNOVER-HOUR-AND-CARD-2800-1:** The last day is offered and can be changed, also days after the customer left; The reading that ends one customer and begins the next is of a day and an hour that a person chooses, and both bills use the same one; Whoever enters gets a new resident card, or an existing card is chosen; the screen says when a card with the same telephone or number exists; Every part of a meter's day is billed to one customer; Before the save the person sees what will happen, and an undo returns it

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_turnover.py
- docs/changes/TURNOVER-HOUR-AND-CARD-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
