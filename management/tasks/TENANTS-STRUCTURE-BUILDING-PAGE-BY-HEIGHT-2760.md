# TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760 — Structure screen: the building picture pages its floors by the height it has, not by a fixed count of 10

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750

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
- **R-TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760-1 / AT-TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760-1:** The building picture's step of the structure screen shows as many floors per page as its free height holds, with the previous/next keys only when needed, instead of a fixed page of 10 floors; the chosen floor stays on the page shown after a resize; no scroll in Hebrew or English at 360x640, 412x915, 390x844, 1024x700, 1024x768, 1280x600, 1280x720 and 1440x900 with buildings of 1, 10 and 30 floors; unit test of the fit and evidence at three sizes; change note

## Deliverables
- the structure screen's building picture in frontend/src/tenants/ and its unit and evidence specs; docs/changes/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
