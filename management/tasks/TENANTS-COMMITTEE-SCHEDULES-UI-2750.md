# TENANTS-COMMITTEE-SCHEDULES-UI-2750 — Tenant Relations: the management board to expose and approve committee schedule values, and the committee phone screen to change them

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
- **R-TENANTS-COMMITTEE-SCHEDULES-UI-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-UI-2750-1:** The management board exposes one value of one schedule with its bound and step, shows the warnings of the schedules review (an indirect lock, siren or gate behind a switch or helper; a schedule that is off), and approves or cancels a committee request with step-up; the committee phone screen changes a value within the bound with a preview; Hebrew and English; evidence on three sizes; its own security review before merge.

## Deliverables
- Frontend board and phone screen, tests, change note, a security review

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
