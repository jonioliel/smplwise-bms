# ARX-SYSTEM-ADMIN-2860 — An Arx user as a system administrator

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** PASSWORD-CHANGE-2860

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
- **R-ARX-SYSTEM-ADMIN-2860-1 / AT-ARX-SYSTEM-ADMIN-2860-1:** An Arx user can be appointed as a system administrator, signs in with two-step verification every time, and another system administrator is changed from inside the building's network only; a file above 64 KB goes up from outside also after a pause

## Deliverables
- docs/changes/ARX-SYSTEM-ADMIN-2860.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
