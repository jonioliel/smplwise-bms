# STICKER-DANGER-ASK-2830 — A serious sticker report without words rings at night only after "is a person in danger now?" was answered yes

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
- **R-STICKER-DANGER-ASK-2830-1 / AT-STICKER-DANGER-ASK-2830-1:** A serious report without words rings at night only after "is a person in danger now?" was answered yes

## Deliverables
- docs/changes/STICKER-DANGER-ASK-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
