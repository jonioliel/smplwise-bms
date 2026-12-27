# BILL-REMOVED-CHAIN-2820 — Each hour of false numbers is counted once, whoever had the meter then

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-BILL-REMOVED-CHAIN-2820-1 / AT-BILL-REMOVED-CHAIN-2820-1:** When a meter passed between several customers, what was counted by mistake is taken off their bills only once.; A meter that passed between several customers: when a customer turnover was not recorded, the system does not always know what was already taken off the bill of another customer. Before taking off what was counted by mistake, check the other bills of the meter too.

## Deliverables
- docs/changes/BILL-REMOVED-CHAIN-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
