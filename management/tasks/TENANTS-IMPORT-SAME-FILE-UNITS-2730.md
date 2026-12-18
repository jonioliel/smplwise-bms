# TENANTS-IMPORT-SAME-FILE-UNITS-2730 — Tenant Relations: in a resident import, an additional unit may refer to an apartment that is created in the same file, so the file need not be imported twice

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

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
- **R-TENANTS-IMPORT-SAME-FILE-UNITS-2730-1 / AT-TENANTS-IMPORT-SAME-FILE-UNITS-2730-1:** In a resident import file, an additional unit row can refer to an apartment created by another row of the same file; the preview shows the dependency, the import creates the apartment first inside one transaction, a reference to a missing apartment is reported per row, and a failure rolls back the whole file; tests cover order, cycles, duplicates and the preview.

## Deliverables
- A branch of its own, tests first, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
