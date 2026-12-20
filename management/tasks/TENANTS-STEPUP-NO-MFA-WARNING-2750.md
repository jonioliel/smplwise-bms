# TENANTS-STEPUP-NO-MFA-WARNING-2750 — Step-up: when the committee step-up is on, an administrator with no second factor is named in the health as an orange warning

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
- **R-TENANTS-STEPUP-NO-MFA-WARNING-2750-1 / AT-TENANTS-STEPUP-NO-MFA-WARNING-2750-1:** With the committee step-up turned on, the management health lists how many administrators and management users have no registered second factor (names visible only to the system administrator), with a link to the security settings; no permanent banner; off when step-up is off; red first.

## Deliverables
- Backend health line, settings link, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
