# AKUVOX-MEDIA-2700 — An intercom station's picture and live video whatever its maker and whether WisKey sent its host: WisKey's published route, the maker's default path, or the station's camera in the home system through the bridge

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-AKUVOX-MEDIA-2700-1 / AT-AKUVOX-MEDIA-2700-1:** The station source order: WisKey's published media.rtsp route; with a host and no route, the maker's default path on port 554 (Akuvox /live/ch00_0, Hikvision and unknown /Streaming/Channels/101 as before); with no host, a catalogued camera entity that is not a recorder channel through the bridge (>= 0.3.1), read as an identity that holds sources.configure; else no_host / bridge_too_old / needs_admin. Every station source passes the camera-source policy and the foreign-stream rule (exact names) before go2rtc sees it (a link-local station is refused: 422 source_not_allowed); no source leaves the server; a station stream nothing wants is removed by exact name (janitor step 'station camera reconcile'); per-station and per-identity delays, a read budget of its own; a station id that is not a plain stream name answers 422 intercom_station_id_unsupported; the Frigate restream answers 409 frigate_restream_refused for a refused recorder address. Change note docs/changes/AKUVOX-MEDIA-2700.md.

## Deliverables
- Branch pilot/AKUVOX-MEDIA-2700 (cut from release/2670-all at c6ab850ad), services/station_camera_source.py (new), intercom_sync / intercom_media / wiskey_camera / go2rtc / frigate_restream changes, change note docs/changes/AKUVOX-MEDIA-2700.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
