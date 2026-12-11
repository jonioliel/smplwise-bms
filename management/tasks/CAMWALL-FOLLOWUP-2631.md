# CAMWALL-FOLLOWUP-2631 — The camera wall's follow-ups: the room control in the camera's settings drawer, the kiosk's room address, demo rooms, dead CSS

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** CAMWALL-REDESIGN-2630, WALL-ROOMS-2630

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
- **R-CAMWALL-FOLLOWUP-2631-1 / AT-CAMWALL-FOLLOWUP-2631-1:** An administrator (sources.configure) sets a camera's room in its settings drawer (the camera's floor's rooms first, the other rooms, "no room", or back to automatic) through PUT / DELETE /cameras/{id}/room, optimistic with a rollback and its reason on an error, the wall's tree following; a viewer without the permission sees no control; a kiosk address with a room (room::<R> / room:<F>:<R>) shows the wall's cameras of that room from the camera list's own floors and rooms, names it in the title and says so when it is gone; the demo wall shows floors and rooms in its area tree / dropdown / phone picker; dead rules of live-camera-css.ts removed with no visual change; target after 2.63.0; change note docs/changes/CAMWALL-FOLLOWUP-2631.md.

## Deliverables
- Branch pilot/CAMWALL-FOLLOWUP-2631 (from release/2630-all 4f964ee0a), change note docs/changes/CAMWALL-FOLLOWUP-2631.md, tests/unit-camwall-followup-2631.spec.ts, tests/evidence-camwall-followup-2631.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
