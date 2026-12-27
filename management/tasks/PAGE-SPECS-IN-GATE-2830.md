# PAGE-SPECS-IN-GATE-2830 — The unit specs that open a page run with every release

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** qa | **Hardware:** False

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
- **R-PAGE-SPECS-IN-GATE-2830-1 / AT-PAGE-SPECS-IN-GATE-2830-1:** Every spec with the mark @unit-page-spec that needs the development server runs in the full gate, or in a fixed run beside it whose result the publish asks for; a skipped file is written as not checked

## Deliverables
- scripts/gate/release_gate.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
