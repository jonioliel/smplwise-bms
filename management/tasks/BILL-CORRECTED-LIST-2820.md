# BILL-CORRECTED-LIST-2820 — What was paid, the sum after the correction, and what is to refund or to add

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-PAID-DIFFERENCE-2820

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
- **R-BILL-CORRECTED-LIST-2820-1 / AT-BILL-CORRECTED-LIST-2820-1:** The card of the customer, the list of customers and the summary of the water bills say how much is to refund or to add. The water summary also says how much was paid and the sum after the correction, and the sum to refund or to add is also said before a bill is marked as paid, for bills issued since 2.81.; Marking a bill as paid keeps no sum, and the system does not know whether a refund really reached the resident. So a refund that was marked stays written.; If a paid bill was corrected: check on the card of the customer that the difference is right.

## Deliverables
- docs/changes/BILL-CORRECTED-LIST-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
