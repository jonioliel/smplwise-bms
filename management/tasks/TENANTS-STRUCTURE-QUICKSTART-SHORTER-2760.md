# TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760 — Structure screen: the quick start panel fits a 1280x600 computer window without scrolling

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
- **R-TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760-1 / AT-TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760-1:** The quick start panel of the structure screen fits a computer window of 1280x600 without scrolling in Hebrew and English (today it is 8 px taller than the screen there, and it fits from 610 px); every choice, field and key stays, with touch targets of the design; the larger sizes look as before; unit or evidence check of the panel's height at 1280x600, 1280x720 and 1440x900 in both languages; change note

## Deliverables
- the structure screen's quick start in frontend/src/tenants/ and its evidence spec; docs/changes/TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
