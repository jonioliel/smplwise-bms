# RETRY-KEEPS-FOCUS-2820 — The keyboard stays on "try again" when a resident's card goes into pages for a moment

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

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
- **R-RETRY-KEEPS-FOCUS-2820-1 / AT-RETRY-KEEPS-FOCUS-2820-1:** A resident's card, for whoever works with the keyboard: the focus stays on "Try again" also when the customer's figures come at that moment.

## Deliverables
- docs/changes/RETRY-KEEPS-FOCUS-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
