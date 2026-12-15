# SHIFT-SCOPE-LIMIT-2670 — The shift summary's incidents section filters by permission before it caps

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** INCIDENTS-SCOPE-LIMIT-2670, SHIFT-HANDOVER-2640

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
- **R-SHIFT-SCOPE-LIMIT-2670-1 / AT-SHIFT-SCOPE-LIMIT-2670-1:** The live incidents section of the shift summary (GET /reports/shift) filters by the reader's permission inside its statement, before the 5000 cap, through the incidents permission clause (services/incidents.scope_clause, renamed from _readable), so a reader of one building is not hidden behind incidents of other buildings; an administrator's counts are the same as before. No migration, no setting, no permission and no change to the answer's shape. Change note docs/changes/SHIFT-SCOPE-LIMIT-2670.md.

## Deliverables
- Branch pilot/SHIFT-SCOPE-LIMIT-2670 (contains INCIDENTS-SCOPE-LIMIT-2670), change note docs/changes/SHIFT-SCOPE-LIMIT-2670.md, services/shift_summary.py (incidents), services/incidents.py (scope_clause), tests/test_shift_scope_limit_2670.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
