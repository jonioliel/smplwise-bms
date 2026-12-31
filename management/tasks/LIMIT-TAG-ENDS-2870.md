# LIMIT-TAG-ENDS-2870 — A camera in regular quality stops saying that the recorder is at its limit five minutes after the refusal

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** MAIN-UNAVAILABLE-2870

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
- **R-LIMIT-TAG-ENDS-2870-1 / AT-LIMIT-TAG-ENDS-2870-1:** A camera in regular quality stops saying that the recorder is at its limit five minutes after the refusal

## Deliverables
- docs/changes/RELEASE-2870-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
