# TENANTS-GATE-PAIR-RESUME-2730 — Tenant Relations: a resume pairing button in the resident card, and a live join code that passes a paused number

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
- **R-TENANTS-GATE-PAIR-RESUME-2730-1 / AT-TENANTS-GATE-PAIR-RESUME-2730-1:** When a resident's number is paused for pairing, the card shows the pause and its end time and a resume pairing button that calls the existing resume route with the same permission; a join code handed out by the management lets the number's next attempt through the pause, with the code's own tries and expiry unchanged; the button is absent when nothing is paused; red tests first; evidence at three sizes. Target 2.73.

## Deliverables
- A branch on top of GATE-PUBLIC-HARDEN-2730, red tests, the change, evidence, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
