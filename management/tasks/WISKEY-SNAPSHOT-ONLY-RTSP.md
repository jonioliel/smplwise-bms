# WISKEY-SNAPSHOT-ONLY-RTSP — Waiting for WisKey: does a still-only door station (R29S) offer RTSP? Until it answers, a contract row with media.snapshot alone has no live video and no guessed route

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
- **R-WISKEY-SNAPSHOT-ONLY-RTSP-1 / AT-WISKEY-SNAPSHOT-ONLY-RTSP-1:** WisKey answers whether still-only stations (R29S) offer RTSP and whether it will publish media.rtsp for them. If WisKey publishes the route, nothing changes in Arx (a published, accepted route is used); if it says the station has RTSP but will not publish it, the lead decides whether Arx may use a route WisKey did not publish (a test first); if not, the row closes as not needed and the rule of AKUVOX-MEDIA-NOMEDIA-2700 stays (no live video, the home-system camera as the fallback). media.snapshot is never fetched over http(s).

## Deliverables
- WisKey's answer recorded in docs/changes/AKUVOX-MEDIA-NOMEDIA-2700.md; a code change only if the answer requires one

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
