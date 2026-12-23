# BILL-SAME-DAYS-WARN-2800 — Before a bill is issued the screen says what is worth a look: days that are on another bill, and readings that need a person's eye

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** TURNOVER-SEAL-2790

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
- **R-BILL-SAME-DAYS-WARN-2800-1 / AT-BILL-SAME-DAYS-WARN-2800-1:** When the parts of a meter that the accounts take on a day add up to more than the whole, the person who issues is told which bill and which days, and decides; A meter that is shared by parts up to the whole is not asked about; The automatic run leaves such a bill as a draft with the reason and sends a notice, in electricity and in water; An issued bill does not change

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_ledger.py
- docs/changes/BILL-SAME-DAYS-WARN-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
