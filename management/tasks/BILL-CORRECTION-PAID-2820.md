# BILL-CORRECTION-PAID-2820 — The sentence about the difference does not push the graph to a second page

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
- **R-BILL-CORRECTION-PAID-2820-1 / AT-BILL-CORRECTION-PAID-2820-1:** On a Hebrew electricity bill that corrects a paid one, the sentence about the difference no longer pushes the usage graph to a second page.; A bill with the sentence about the difference that was issued by 2.81 looks a little closer, with the same sums and the same text.

## Deliverables
- docs/changes/BILL-CORRECTION-PAID-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
