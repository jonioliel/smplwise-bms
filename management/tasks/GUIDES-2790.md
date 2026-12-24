# GUIDES-2790 — The guide pages of 2.79, in Hebrew and in English: customers, turnover, unit types, meter settings, announcements

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** docs | **Hardware:** False

**Dependencies:** CUSTOMER-REVIEW-2790, ANNOUNCE-TARGET-2790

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
- **R-GUIDES-2790-1 / AT-GUIDES-2790-1:** The customers, the turnover, the unit types, the settings of the meters and the targets of an announcement each have a page in Hebrew and in English; Every button, field and message that a page quotes is in the code in the language of the page; A page that was not checked on a running system says so; GUIDE_ALL_HE.html is built from the pages of the release

## Deliverables
- docs/user-guide/he/57-station-announcements_HE.md
- docs/user-guide/en/57-station-announcements_EN.md
- docs/user-guide/he/55-customer-turnover_HE.md
- docs/user-guide/en/55-customer-turnover_EN.md
- docs/changes/GUIDES-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
