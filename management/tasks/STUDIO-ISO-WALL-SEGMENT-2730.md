# STUDIO-ISO-WALL-SEGMENT-2730 — In the overall iso view the existing cutaway keeps the south-west wall run at full height, so a room behind it cannot be clicked

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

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
- **R-STUDIO-ISO-WALL-SEGMENT-2730-1 / AT-STUDIO-ISO-WALL-SEGMENT-2730-1:** The overview cutaway judges each wall run by its point nearest to the camera, so no full-height run stands between the camera and a room; evidence on three viewports. Target 2.73.

## Deliverables
- A branch of its own, evidence on three viewports, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
