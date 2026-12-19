# GATE-ANCHOR-RELCHECK — A known failure in the release readiness check, such as the UI build stamp, must not disqualify a full run from serving as the base of a targeted run

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** engineering | **Hardware:** False

**Dependencies:** None

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "deep",
  "review": "deep",
  "effort": "high",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-GATE-ANCHOR-RELCHECK-1 / AT-GATE-ANCHOR-RELCHECK-1:** A known failure of the release readiness check no longer disqualifies a full run from being used as the base of a targeted run; the engine change is tested, and a security review is required because it touches how a gate result is trusted. Low priority, after the weekend.

## Deliverables
- A branch of its own, the engine change, tests, review notes, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
