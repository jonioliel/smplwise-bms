# TENANTS-DEMO-2730 — Tenant Relations in demo mode

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-TENANTS-DEMO-2730-1 / AT-TENANTS-DEMO-2730-1:** The Tenant Relations module works in demo mode with generated data only (buildings, units, residents, inquiries, payment requests); no real phone numbers and no outgoing messages; the demo data resets with the demo; Hebrew and English.

## Deliverables
- A branch of its own, demo seed, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
