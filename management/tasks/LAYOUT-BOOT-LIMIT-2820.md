# LAYOUT-BOOT-LIMIT-2820 — A long sweep whose application did not start says so after a minute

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
- **R-LAYOUT-BOOT-LIMIT-2820-1 / AT-LAYOUT-BOOT-LIMIT-2820-1:** A long sweep whose application did not start says so after a minute

## Deliverables
- docs/changes/LAYOUT-BOOT-LIMIT-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
