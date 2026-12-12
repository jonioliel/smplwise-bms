# NMC-VIDEO-2632 — NMC live video: WebRTC answer bound, per-recorder stream sync, no needless go2rtc rewrites

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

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
- **R-NMC-VIDEO-2632-1 / AT-NMC-VIDEO-2632-1:** The live player's WebRTC ICE bound and first-frame cap start when go2rtc's answer arrives; the wait for the answer has its own bound (installation setting media.webrtc_answer_s, 3..30 s, default 10) and reason answer_timeout (audited on the MSE socket, never an ICE miss, never the tab's WebRTC-unreachable memory); the periodic go2rtc stream sync continues past a failing recorder (per-stream refusals per camera, recorder-level failures skip that recorder's remaining cameras once), records failed_recorders and shows each failing recorder as a health warning (summary item and report line); the applied source of every smplwise_ stream is recorded durably as keyed digests (key in keys/, no credentials in the file), an unchanged stream is never rewritten (also after a restart), a stream with viewers only on a proven source change, concurrent opens write once, foreign streams are never touched. Change note docs/changes/NMC-VIDEO-2632.md; target 2.63.2.

## Deliverables
- Branch pilot/NMC-VIDEO-2632 (from release/2631-all), change note docs/changes/NMC-VIDEO-2632.md, backend and frontend tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
