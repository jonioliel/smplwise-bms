# STUDIO-ROOM-OCCLUDE — Plan studio on the tablet: a selected room stays in sight - it no longer disappears behind a wall after the room focus

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** DEVICES-LIVE-REDS-2670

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
- **R-STUDIO-ROOM-OCCLUDE-1 / AT-STUDIO-ROOM-OCCLUDE-1:** On a narrow stage (tablet, 1024 px) the room focus keeps the selected room in sight and clickable: the camera does not come closer than the walls' height allows, or the walls around the focused room are cut away (the lead's decision of 16.12, option a of DEVICES-LIVE-REDS-2670's open question 2). Then evidence-plan-studio-4's live map 2 step passes on the tablet as on the desktop; desktop and phone keep their look.

## Deliverables
- A frontend change in the 3D plan's room focus (room-focus.ts focusPose / roomCardPlace) with its test; change note docs/changes/STUDIO-ROOM-OCCLUDE.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
