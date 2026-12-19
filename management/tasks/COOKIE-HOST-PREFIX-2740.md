# COOKIE-HOST-PREFIX-2740 — Design note: moving the Arx and gate cookies from the __Secure- prefix to __Host- with Path=/

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-COOKIE-HOST-PREFIX-2740-1 / AT-COOKIE-HOST-PREFIX-2740-1:** A design note in docs/security lists every cookie, its path, what Path=/ would change, the migration of existing sessions without a mass sign-out, and a recommendation; no code change in this row. Target 2.74.

## Deliverables
- A design note and the decision for the owner

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
