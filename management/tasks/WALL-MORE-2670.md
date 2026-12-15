# WALL-MORE-2670 — Wall follow-ups of the review of 15.12: a red browser case for the late first picture, two tiles of one camera, the watch reset, the retry key's name and focus, the kiosk health pill

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** WALL-FOLLOWUPS-2660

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
- **R-WALL-MORE-2670-1 / AT-WALL-MORE-2670-1:** On the walls: a browser case that is red on the source before WALL-FOLLOWUPS-2660's fix proves that a working camera with a late first picture is not skipped on a rotating kiosk; two tiles of one silent camera share one wait instead of climbing twice as fast; a reset of the video service keeps the waits' listener; the tile's retry key names its camera and keeps the focus; the kiosk's health pill keeps a name in the other language whole and has an accessible name (role status). Frontend only, no look change. Change note docs/changes/WALL-MORE-2670.md.

## Deliverables
- Branch pilot/WALL-MORE-2670 (contains WALL-FOLLOWUPS-2660, already in 2.66), change note docs/changes/WALL-MORE-2670.md, api/live-waits.ts, api/video-service.ts, components/sw-live-player.ts, components/sw-camera-tile.ts, screens/kiosk-wall.ts, new cases in evidence-wall-retry-2660, layout-kiosk-health-pill-2660 and unit-live-waits-2660

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
