# HEALTH-PUBLIC-LINES-2730 — Health lines of the public surface: a 24-hour view for gate errors and requests without the client address, and a neutral state before the hostnames are compared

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
- **R-HEALTH-PUBLIC-LINES-2730-1 / AT-HEALTH-PUBLIC-LINES-2730-1:** The residents' gate health line turns orange for server errors or requests without the client-address header only within the last 24 hours and above a share of the requests, not for one such request since the start; the public origin line shows a neutral state, not ok, before the hostnames have been compared after a restart, and keeps its last warning across a restart without storing a hostname; red tests first. Target 2.73.

## Deliverables
- A branch on top of GATE-JOIN-LIMITS-2730, red tests, the change, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
