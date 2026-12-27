# BILL-PAID-DIFFERENCE-2820 — A corrected bill of a paid bill is a debt of the difference, not of its whole sum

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
- **R-BILL-PAID-DIFFERENCE-2820-1 / AT-BILL-PAID-DIFFERENCE-2820-1:** A corrected bill of a paid bill is counted in the lists by the difference only, and not by its whole sum. A refund to a resident is not counted as a debt and not as late. Where the settings say that such a bill is issued "to pay, with a due date", it is still counted by its whole sum, and as late after that day.; If a draft changed after it was shown, the first press on "issue" shows the draft as it is now, and only the next press issues it.; The sums of the debts may go down, because a corrected bill of a paid bill is now counted by the difference. The bills themselves do not change.

## Deliverables
- docs/changes/BILL-PAID-DIFFERENCE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
