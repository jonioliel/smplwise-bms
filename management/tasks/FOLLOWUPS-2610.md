# FOLLOWUPS-2610 — 2.60 review follow-ups L3, L4, L8 and the Akuvox read-only open questions 2 and 3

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
- **R-FOLLOWUPS-2610-1 / AT-FOLLOWUPS-2610-1:** Dropdown tabs in placement 3 no longer cover the camera wall controls (the controls move under the title when there is no room); a no-change phone layout save keeps the automatic layout; a help line says the computer wall always uses the small controls; automations and scenes that unlock a read-only station's lock carry the station_read_only warning and stay refused at run, enable and apply; the acceptance page explains the read-only station; merged into the 2.61.0 train (release/2610-all), change note docs/changes/FOLLOWUPS-2610.md.

## Deliverables
- Branch pilot/FOLLOWUPS-2610, change note docs/changes/FOLLOWUPS-2610.md, backend test_followups_2610, unit and evidence specs

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
