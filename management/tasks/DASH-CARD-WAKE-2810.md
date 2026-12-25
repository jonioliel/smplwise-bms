# DASH-CARD-WAKE-2810 — The dashboard card wakes by itself after the device slept (bridge 0.10.13)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** HA-2701-READY-2640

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
- **R-DASH-CARD-WAKE-2810-1 / AT-DASH-CARD-WAKE-2810-1:** A card whose session ended while the device slept comes back without a person; The bridge goes to 0.10.13

## Deliverables
- docs/changes/DASH-CARD-WAKE-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
