# METER-CATCH-UP-HOLD-2820 — A completion in a bill is told as a completion, and the bill goes out

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-GAP-CAUGHT-UP-2820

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
- **R-METER-CATCH-UP-HOLD-2820-1 / AT-METER-CATCH-UP-HOLD-2820-1:** A meter that showed the same number for some days and then added the consumption at once: before the bill is issued it says that this is a completion, and when the amount fits the ordinary consumption the system no longer proposes to take it off.; A bill with a completion of several days at once still waits for a person to approve it.

## Deliverables
- docs/changes/METER-CATCH-UP-HOLD-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
