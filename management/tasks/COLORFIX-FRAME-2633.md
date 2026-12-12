# COLORFIX-FRAME-2633 — Colour fix: no picture lost after a keyframe (unit guard before the metadata filter)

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
- **R-COLORFIX-FRAME-2633-1 / AT-COLORFIX-FRAME-2633-1:** The per-recorder colour fix (nvr_extra.color_fix, COLOR-FLAG-2620) never costs a picture: ffmpeg's h264_metadata / hevc_metadata drop a whole access unit when one of its units cannot be read (NMC 12.12: nvr-2 sub streams, 49 of 50 pictures per GOP, dark-green tiles on a hardware decoder), so the go2rtc source and the export's remux run filter_units first in the same -bsf:v chain and hand the metadata filter only coded slices and parameter sets (H.264 unit types 1-5 and 7-8, H.265 0-34); the colour description is still rewritten to BT.709 without re-encoding; the chain has no whitespace and no '|'; a stream holding the 2.62 source is rewritten once. Change note docs/changes/COLORFIX-FRAME-2633.md; target 2.63.3.

## Deliverables
- Branch fix/COLORFIX-FRAME-2633 (from release/2632-all), change note docs/changes/COLORFIX-FRAME-2633.md, backend tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
