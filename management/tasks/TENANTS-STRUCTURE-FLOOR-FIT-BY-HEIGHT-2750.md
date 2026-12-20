# TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 — Structure screen: the floor step pages its apartments by the height it has, not by fixed numbers per width

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750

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
- **R-TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750-1 / AT-TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750-1:** The floor step of the structure screen measures its free height and shows as many apartment rows per page as fit, with previous/next keys only when needed, on every screen; today fixed counts per width leave a scroll on phones 700 to 885 px high and on short computer windows (1280x720 and 1024x700); no scroll in Hebrew or English at 360x640, 412x915, 390x844, 1024x700, 1024x768, 1280x720 and 1440x900 with floors of 1 to 8 apartments; unit test of the fit and evidence at three sizes; change note

## Deliverables
- the structure screen's floor step in frontend/src/tenants/ and its unit and evidence specs; docs/changes/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
