# TENANTS-EN-LAYOUT-PHONE-2750 — Tenant Relations: the English layout of the structure screen on a phone, the tablet quick-start labels and the payment form text fit without overflow or overlap

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-TENANTS-EN-LAYOUT-PHONE-2750-1 / AT-TENANTS-EN-LAYOUT-PHONE-2750-1:** In English at 390 px the structure screen has no horizontal overflow (today 102 px); at tablet width the quick-start labels do not overlap; the payment form texts are not clipped; Hebrew is unchanged; evidence at three sizes; pixel baselines refreshed on the runner if they change

## Deliverables
- frontend screens of the structure page, quick start and payment form; docs/changes/TENANTS-EN-LAYOUT-PHONE-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
