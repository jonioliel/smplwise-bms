# CUSTOMER-ROLE-MIXED-RIGHTS-2810 — The button of a turnover for whoever holds a mix of permissions

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** CUSTOMER-ROLE-2800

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
- **R-CUSTOMER-ROLE-MIXED-RIGHTS-2810-1 / AT-CUSTOMER-ROLE-MIXED-RIGHTS-2810-1:** The button of a turnover is shown to whoever the server lets carry it out, for every mix of permissions, and to nobody else; The rule is asked in one place, by permission and not by the name of a role

## Deliverables
- docs/changes/CUSTOMER-ROLE-MIXED-RIGHTS-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
