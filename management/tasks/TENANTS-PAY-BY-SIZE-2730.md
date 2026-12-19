# TENANTS-PAY-BY-SIZE-2730 — Tenant Relations: the amount of a payment request by unit type or by area, with a preview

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
- **R-TENANTS-PAY-BY-SIZE-2730-1 / AT-TENANTS-PAY-BY-SIZE-2730-1:** A payment request can set the amount per unit type or per area (a rate times the area), in addition to the existing way; a preview shows each unit and its amount before sending and the totals; rounding is defined and tested; a unit without an area or type is listed and not silently skipped; Hebrew and English, no scrolling on desktop, tablet or phone.

## Deliverables
- A branch of its own, tests first, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
