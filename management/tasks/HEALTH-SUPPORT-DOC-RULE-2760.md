# HEALTH-SUPPORT-DOC-RULE-2760 — Health: one rule for every check the support document leaves out - it does not count in the document's overall status either

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** TENANTS-STEPUP-NO-MFA-WARNING-2750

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
- **R-HEALTH-SUPPORT-DOC-RULE-2760-1 / AT-HEALTH-SUPPORT-DOC-RULE-2760-1:** One rule instead of the hand-kept LOCAL_ONLY_CHECKS list: a health check that the support document's allow-list drops (step_up_methods, tenants_pair_holds, public_origin, tenants_privacy, tenants_gate* and any later one) does not count in that document's overall status, so the document never says 'warning' without a check that explains it; the health screen and every other reader of the report keep counting all checks; a new check needs no second list; tests cover each dropped check today and an invented new one; change note

## Deliverables
- services/health_report.py, services/support_technical.py and their tests; docs/changes/HEALTH-SUPPORT-DOC-RULE-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
