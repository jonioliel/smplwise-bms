# METERS-WIDTH-2820 — Large numbers and long names on the screens of the meters and the bills

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-METERS-WIDTH-2820-1 / AT-METERS-WIDTH-2820-1:** Large numbers are whole on the screens of the meters and the bills, and the currency sign stays beside its amount. A very long name may still be shortened, and the full name is shown when the mouse is over it.

## Deliverables
- docs/changes/METERS-WIDTH-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
