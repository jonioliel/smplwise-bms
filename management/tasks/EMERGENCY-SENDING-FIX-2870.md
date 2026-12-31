# EMERGENCY-SENDING-FIX-2870 — A lock that is on its way is not forgotten

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** EMERGENCY-UNLOCK-FIRST-2870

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
- **R-EMERGENCY-SENDING-FIX-2870-1 / AT-EMERGENCY-SENDING-FIX-2870-1:** A lock that is on its way stays "sending" when the question of the open is cancelled, and its failure is always told

## Deliverables
- docs/changes/EMERGENCY-SENDING-FIX-2870.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
