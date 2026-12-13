# FIX-2632-REVIEW — FIX-2632-REVIEW - the 2.63.2 code review findings: watched streams are not re-created, sync audit on change, forced rewrite, failed recorders shown

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** NMC-VIDEO-2632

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
- **R-FIX-2632-REVIEW-1 / AT-FIX-2632-REVIEW-1:** A go2rtc stream whose producer is connected (listed by its connection's address: the ffmpeg input, the loopback address of a named base stream, a native address without its # parameters) is compared as far as that shows and the durable applied-source record decides: a watched stream with unchanged settings is never re-created by a live open or by repeated stream syncs (also after a restart), a changed colour fix, password or channel is written, a missing stream is written; the media.streams.sync audit row of a background run is written when a stream was written or the set of failing recorders changed; health says N of M streams; a playback generation is never recorded (no state-file write per seek); the manual sync answers failed_recorder_details and takes force=true (every recorder-channel stream written again, only smplwise_ names, audited), the screen and the setup wizard name the recorders that were not built. Change note docs/changes/FIX-2632-REVIEW.md; target 2.63.2.

## Deliverables
- Branch fix/2632-review (from release/2632-all), change note docs/changes/FIX-2632-REVIEW.md, backend and frontend tests, the go2rtc 1.10.0 active-streams fixture

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
