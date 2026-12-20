# COOKIE-LEGACY-READ-REMOVE-2760 — Remove the read of the legacy __Secure- cookie names of the resident gate and the vendor portal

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
- **R-COOKIE-LEGACY-READ-REMOVE-2760-1 / AT-COOKIE-LEGACY-READ-REMOVE-2760-1:** Not before 22.3.2027 (90 days after 2.74): the gate and the vendor portal read only the __Host- names; the legacy names are still deleted on sight for one more release; tests updated; change note.

## Deliverables
- Backend change, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
