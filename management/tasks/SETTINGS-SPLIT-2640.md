# SETTINGS-SPLIT-2640 — Settings screen chunk split: tab rows load with their tab (2.63.x row)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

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
- **R-SETTINGS-SPLIT-2640-1 / AT-SETTINGS-SPLIT-2640-1:** The settings screen's own chunk (static closure of screens/system-diagnostics.ts less the entry chunk, tests/unit-diag-tabs-2440.spec.ts) is well under the original 575,000 source bytes and its budget is lowered back; the rows of every settings tab that has a chunk of its own come with that chunk (screens/system-diagnostics-<tab>-view.ts) and are drawn only after it landed, behind the existing loading panel; deep links to a tab, the settings search and RTL/LTR/phone layouts are unchanged. Scope and sizes: docs/changes/SETTINGS-SPLIT-2640.md; target the 2.63.x train.

## Deliverables
- Branch pilot/SETTINGS-SPLIT-2640, change note docs/changes/SETTINGS-SPLIT-2640.md, the eight tab view modules, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
