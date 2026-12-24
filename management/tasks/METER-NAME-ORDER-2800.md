# METER-NAME-ORDER-2800 — Meters are listed in counting order: 1, 2, 3, 10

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
- **R-METER-NAME-ORDER-2800-1 / AT-METER-NAME-ORDER-2800-1:** Every list of meters, electricity and water, is in counting order (1, 2, 3, 10 and not 1, 10, 2): the meters, the diagram, which meter feeds which, the choice of a meter, a customer, the form of a new account, the reports; The meters of a new bill are listed the same way and its sums do not change; A bill that was already issued stays exactly as it was; Paging and choosing several meters work as before

## Deliverables
- smplwise_vms/backend/smplwise/services/natural_name.py
- smplwise_vms/backend/smplwise/services/energy_formula.py
- docs/changes/METER-NAME-ORDER-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
