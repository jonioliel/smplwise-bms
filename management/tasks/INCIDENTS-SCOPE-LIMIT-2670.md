# INCIDENTS-SCOPE-LIMIT-2670 — The incidents list filters by permission before it caps

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** ALARM-PROCEDURE-2660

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
- **R-INCIDENTS-SCOPE-LIMIT-2670-1 / AT-INCIDENTS-SCOPE-LIMIT-2670-1:** The incidents summary pill and the open and closed lists filter by the reader's permission inside their statement, before the 500 cap, so a reader of one building is not hidden behind newer incidents of other buildings; a reader of everything gets the same rows as before; the statements use the existing indexes. No migration, no setting, no permission and no change to any answer's shape. Change note docs/changes/INCIDENTS-SCOPE-LIMIT-2670.md.

## Deliverables
- Branch pilot/INCIDENTS-SCOPE-LIMIT-2670, change note docs/changes/INCIDENTS-SCOPE-LIMIT-2670.md, services/incidents.py (visible, the permission clause), tests/test_incidents_scope_limit_2670.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
