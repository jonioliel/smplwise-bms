# WATER-BILLS-200-2820 — The bills are counted by the server, and their lists go page by page

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-WATER-BILLS-200-2820-1 / AT-WATER-BILLS-200-2820-1:** The numbers and the search on the screens of the bills, and the file of the water bills, are of all the bills, and the list goes on page by page; until now they were of the first 200 water bills and the first 500 electricity bills.; The customer screens of electricity and water show all the customers, also when there are more than 200 for water or 500 for electricity.; When the card of a customer has more than 60 bills of one kind, it says that 60 are shown and how many there are, with a link to all the bills of the customer.

## Deliverables
- docs/changes/WATER-BILLS-200-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
