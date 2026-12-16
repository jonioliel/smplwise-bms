# WALL-FOLLOWUPS-2660 — Follow-ups of the wall work: silent cameras, alert tile, rotation hint, opaque banner, kiosk header

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** KIOSK-WALL-2641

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
- **R-WALL-FOLLOWUPS-2660-1 / AT-WALL-FOLLOWUPS-2660-1:** A camera listed online that sends nothing is asked for less and less, and at once when it may be back; a camera that was offline goes live again on the camera wall when it returns; a tile goes on asking after the server said the stream failed; 'the page seen again' asks again only when every camera waits again; the alert tile's picture stays above its foot at every size; the settings say when the rotation time is too short for the page; the system banner is opaque in every look; the kiosk header names the first fault and how many more, and wraps. Change note docs/changes/WALL-FOLLOWUPS-2660.md.

## Deliverables
- Branch pilot/WALL-FOLLOWUPS-2660, change note docs/changes/WALL-FOLLOWUPS-2660.md, src/api/live-waits.ts, evidence-wall-retry-2660, evidence-kiosk-rotate-hint-2660, evidence-banner-opaque-2660, layout-wall-alert-tile-2660, layout-kiosk-health-pill-2660, unit-live-waits-2660, unit-wall-followups-2660

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
