# TURNOVER-WAITING-DRAFT-2820 — The last bill waits because its automatic issue went wrong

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
- **R-TURNOVER-WAITING-DRAFT-2820-1 / AT-TURNOVER-WAITING-DRAFT-2820-1:** A customer turnover says when the last bill waits for approval because something went wrong in the automatic issue, and opens it from there. The turnover does not wait for it.

## Deliverables
- docs/changes/TURNOVER-WAITING-DRAFT-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
