# SETTINGS-NAV-ROOM-2610 — Settings column: upkeep and diagnostics rows in their own group (תחזוקה ואבחון)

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
- **R-SETTINGS-NAV-ROOM-2610-1 / AT-SETTINGS-NAV-ROOM-2610-1:** The 19-row "system and infrastructure" settings group is split; the upkeep and diagnostics rows form the new group "תחזוקה ואבחון" (same rows and addresses), the longest group is 9 rows and the column fits 1440x900 with headroom; the navigation stays in the lazy settings chunk of ENTRY-DIET-2610; merged into the 2.61.0 train (release/2610-all), change note docs/changes/SETTINGS-NAV-ROOM-2610.md.

## Deliverables
- Branch pilot/SETTINGS-NAV-ROOM-2610, change note docs/changes/SETTINGS-NAV-ROOM-2610.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
