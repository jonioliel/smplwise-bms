# AKUVOX-MEDIA-NOMEDIA-2700 — A WisKey contract row with a host and no published video route means 'no video now': no default path guessed and the station stream removed (the 2.70 train)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** AKUVOX-MEDIA-2700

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
- **R-AKUVOX-MEDIA-NOMEDIA-2700-1 / AT-AKUVOX-MEDIA-NOMEDIA-2700-1:** A WisKey row of the media contract (provider and api_profile) with a host and no published, accepted RTSP route is 'no route': Arx never builds the maker's default path with its own credentials for it, the station's go2rtc stream is removed, and the home-system camera stays the fallback; a pre-contract row keeps the default path; one copy of the decision under one lock (a newer copy meanwhile answers 503). Change note docs/changes/AKUVOX-MEDIA-NOMEDIA-2700.md.

## Deliverables
- Branch pilot/AKUVOX-MEDIA-NOMEDIA-2700 (head 990d966e7, code 056f9aa13), to be merged into the 2.70 train

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
