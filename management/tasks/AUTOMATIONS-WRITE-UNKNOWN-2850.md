# AUTOMATIONS-WRITE-UNKNOWN-2850 — A change of an automation whose answer was lost is not recorded as failed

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
- **R-AUTOMATIONS-WRITE-UNKNOWN-2850-1 / AT-AUTOMATIONS-WRITE-UNKNOWN-2850-1:** When the answer to a write of an automation is lost, the server reads whether it was done

## Deliverables
- docs/changes/AUTOMATIONS-WRITE-UNKNOWN-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
