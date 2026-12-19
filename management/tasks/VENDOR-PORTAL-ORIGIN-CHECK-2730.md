# VENDOR-PORTAL-ORIGIN-CHECK-2730 — The vendor portal's cookie routes get the same Origin check as the gate's cookie routes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-VENDOR-PORTAL-ORIGIN-CHECK-2730-1 / AT-VENDOR-PORTAL-ORIGIN-CHECK-2730-1:** Every state-changing vendor portal route that relies on its cookie refuses a request whose Origin is present and not the portal's own, with the same refusal as the gate; GET stays open; red tests first. Target 2.73.

## Deliverables
- A branch of its own, red tests, the check, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
