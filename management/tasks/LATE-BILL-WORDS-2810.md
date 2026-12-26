# LATE-BILL-WORDS-2810 — A later bill that is issued first does not repeat what an earlier draft took off

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-JUMP-REMOVE-2800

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
- **R-LATE-BILL-WORDS-2810-1 / AT-LATE-BILL-WORDS-2810-1:** A jump that is off a draft already is not said as counted and not offered again; A jump over the end of a bill can be taken off both bills as far as it was too much; An issued bill does not change

## Deliverables
- docs/changes/LATE-BILL-WORDS-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
