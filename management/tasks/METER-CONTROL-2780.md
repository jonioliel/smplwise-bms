# METER-CONTROL-2780 — Meter control: every meter with every value, a line diagram, compare, alerts and one page for a meter (owner approval 2026-12-22)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METERS-EASY-CONNECT-2780, METER-CONTROL-SERVER-2780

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
- **R-METER-CONTROL-2780-1 / AT-METER-CONTROL-2780-1:** The page is a tab of electricity and its two inner rows follow the tab settings in every style, mode and size; A fresh 0 is 0, a missing value is a dash with a reason, a late value shows its hour, a computed value is marked; One address for the page of a meter, opened from the meters, the account and the customer; The tree and the limits are set by energy.manage; messages are off until turned on; A server without the routes gets one clear message; No scroll on a desktop with 107 meters; Hebrew and English; light and dark

## Deliverables
- frontend/src/meter-control/*
- frontend/src/screens/electricity/settings-tree.ts
- frontend/src/screens/electricity/settings-alerts.ts
- docs/user-guide/he/53-meter-control_HE.md
- docs/changes/METER-CONTROL-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
