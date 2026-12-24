# CUSTOMER-RESTORE-ACCESS-2800 — What an erased person leaves behind at a customer, also after a backup is merged

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-RESTORE-CONTACT-2800, BILLS-PAGE-ACCESS-2800, TURNOVER-HOUR-AND-CARD-2800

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
- **R-CUSTOMER-RESTORE-ACCESS-2800-1 / AT-CUSTOMER-RESTORE-ACCESS-2800-1:** A resident who is erased also leaves the customers he was in before; a customer that somebody else is in takes the name of who stays; a merge of a backup brings neither back; who may still be asked about a customer is decided in one place, also after a turnover at an hour

## Deliverables
- pilot/CUSTOMER-RESTORE-ACCESS-2800

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
