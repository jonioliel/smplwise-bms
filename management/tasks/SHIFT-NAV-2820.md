# SHIFT-NAV-2820 — The shift as an area of the main menu

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** SHIFT-AREA-2820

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
- **R-SHIFT-NAV-2820-1 / AT-SHIFT-NAV-2820-1:** After the upgrade the "Shift" area is shown at once to whoever can create a team: the site administrator and the system administrator. An operator sees it only once there is a team that they may see, and a member of a team always sees it. At a site that already used the shift summary, the summary and the handover moved there from the security screens: whoever was permitted to see them sees "Now", without the board and the team. Old links lead to the new place. Where the shift was hidden, or its page was closed, it stays closed.; On a phone with more than six areas, the bottom menu shows five and "More". The settings can bring them all back to one row.; If the site used the shift summary: open "Shift" and check that the summary and the handover are there.

## Deliverables
- docs/changes/SHIFT-NAV-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
