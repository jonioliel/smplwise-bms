# WISKEY-SNAPSHOT-ONLY-RTSP — Still-only door stations (R29S): live video only once WisKey publishes an RTSP route for them; until then snapshot-only with the home-system camera as the fallback

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** AKUVOX-MEDIA-NOMEDIA-2700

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
- **R-WISKEY-SNAPSHOT-ONLY-RTSP-1 / AT-WISKEY-SNAPSHOT-ONLY-RTSP-1:** When WisKey publishes media.rtsp for R29S (after it adds and verifies RTSP for it in the firmware), a published, accepted route is used with no Arx change - checked once against that WisKey version; until then an R29S row of the media contract stays still-only (a still route alone is 'no route', no guessed RTSP path) with the station's home-system camera as the fallback, as AKUVOX-MEDIA-NOMEDIA-2700 decision 2 already does. media.snapshot is never fetched over http(s).

## Deliverables
- WisKey's answer recorded in docs/changes/AKUVOX-MEDIA-NOMEDIA-2700.md section 6a; when WisKey publishes the R29S route: one check against that WisKey version, a code change only if it shows one is needed

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
