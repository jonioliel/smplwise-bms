# TENANTS-LOBBY-QR-2750 — Tenant Relations: a printable lobby poster with the building's join QR code

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-TENANTS-LOBBY-QR-2750-1 / AT-TENANTS-LOBBY-QR-2750-1:** The management screen makes a printable A4 poster (PDF and print view) per building: the building name, a short Hebrew text (and English), the join QR of the residents' page and the join steps; the QR carries no secret beyond the existing public join link; regenerating the join code invalidates old posters and the screen says so; only managers of the building can make it; red first; evidence.

## Deliverables
- Backend PDF or print route, the screen button, tests, evidence, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
