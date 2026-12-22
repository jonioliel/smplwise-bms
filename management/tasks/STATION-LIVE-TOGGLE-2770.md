# STATION-LIVE-TOGGLE-2770 — Entry screens: a picture or live video on the station cards - one common choice for every station and a key per card, kept per user; the entry center's empty still, cut name and 'camera only' line

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-STATION-LIVE-TOGGLE-2770-1 / AT-STATION-LIVE-TOGGLE-2770-1:** Both entry screens (stations and doors, the entry center) offer a common picture / live video choice in their toolbar and a key on every camera card: the common choice switches every station and forgets the cards' own choices, a card's key switches that card only and wins until the next common press; the choice is kept per signed-in user and shared by the two screens; default picture. No camera: no key; a picture-only station stays a picture; access.station_media off: the common choice disabled with its reason (the setting's default unchanged); no video.live: no keys; a failed stream falls back to the picture with a small mark and is tried again after a minute. Live plays only in a card on screen in a visible tab, within the camera cards' live cap, never beside the drawer's own player; no new player, no server change. The entry center's still shows a loading state until its first picture, says so with 'try again' when it fails and asks again by itself; the name wraps to two lines; 'camera only' only with a camera. Red tests first.

## Deliverables
- frontend/src/wiskey/station-picture.ts, frontend/src/components/wk-station-picture.ts, the two entry screens (wiskey-stations*, wiskey-overview), their catalogue words, tests/unit-station-live-toggle-2770.spec.ts, tests/evidence-station-live-toggle-2770.spec.ts; docs/changes/STATION-LIVE-TOGGLE-2770.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
