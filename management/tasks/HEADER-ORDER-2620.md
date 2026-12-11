# HEADER-ORDER-2620 — Header order: the navigation chips at the start edge, the page title right after them, the controls row flush under it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-HEADER-ORDER-2620-1 / AT-HEADER-ORDER-2620-1:** On a wide screen the navigation chips sit at the start edge, the page title follows them and the page controls row starts flush under it at the start edge (RTL: the right), the logos and status dot stay at the far end, LTR mirrors it; placement 4 is the default everywhere and stays changeable in the settings (sw-page actions-stack attribute); target 2.63.0 (first planned as 2.62.1, owner decisions of 10.12); change note docs/changes/HEADER-ORDER-2620.md.

## Deliverables
- Branch pilot/HEADER-ORDER-2620, change note docs/changes/HEADER-ORDER-2620.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
