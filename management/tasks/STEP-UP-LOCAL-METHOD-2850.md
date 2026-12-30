# STEP-UP-LOCAL-METHOD-2850 — Asking on the local network also needs an authenticator code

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
- **R-STEP-UP-LOCAL-METHOD-2850-1 / AT-STEP-UP-LOCAL-METHOD-2850-1:** Asking on the local network also needs an authenticator code, and "My account" says so after the code was removed

## Deliverables
- docs/changes/STEP-UP-LOCAL-METHOD-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
