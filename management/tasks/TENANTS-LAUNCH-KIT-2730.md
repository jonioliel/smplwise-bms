# TENANTS-LAUNCH-KIT-2730 — Tenant Relations launch kit: a guide for a management company, a draft privacy notice for residents, and a checklist for the first site

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** docs | **Hardware:** False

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
- **R-TENANTS-LAUNCH-KIT-2730-1 / AT-TENANTS-LAUNCH-KIT-2730-1:** Documents only: a management-company guide, a draft resident privacy notice (Hebrew and English, marked as a draft for counsel), and a step list for the first site. The public documents carry no site names, addresses or personal data; site-specific parts are private and kept outside the public repository.

## Deliverables
- Documents in docs/ for the public parts and in private/ for the rest

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
