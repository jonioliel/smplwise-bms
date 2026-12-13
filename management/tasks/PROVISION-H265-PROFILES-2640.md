# PROVISION-H265-PROFILES-2640 — Provision-ISR (and Hikvision): H.264, H.265 and H.265+ through Arx's encoding tool, with an exact undo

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
- **R-PROVISION-H265-PROFILES-2640-1 / AT-PROVISION-H265-PROFILES-2640-1:** An installer switches camera streams between H.264, H.265 and H.265+ (smart codec) through Arx's own encoding tool - preview, confirm, change log, undo - on Provision-ISR and Hikvision recorders, every layout equal (all H.264, all H.265, mixed, H.265+). The Provision adapter lists the stream's profiles under every H.26x codec (no more profile_unavailable on H.264 -> H.265) and smart codec per codec (smart_codec_by_codec); a bitrate / GOP the stream holds outside the published range (the site's 4096 kbps under 3072) never blocks a write and is never clamped by the planner; fields the recorder changes on its own are recorded with the change (device_changed, note, audit) and the undo writes every recorded value it can back EXACTLY (restore past the range check; one completing write when a codec switch moved a value again, resumable; a refusal is reported, never clamped); a value that cannot be written back (None, B-frames, a field the stream no longer carries) is reported not_restored, values changed during a write with an unknown outcome are recorded unconfirmed and go back only through the operator's explicit 'restore the remaining values', and an undo is never reported done while a recorded value is still missing (409 nvr_partially_restored); the explicit restore is bound to the etag and the values its confirmation showed (shown open, unconfirmed values marked, focus on cancel), 'leave as it is' closes a partially restored change without any device write, both audited; undo-all steps over a stream it cannot complete and carries on; the preview warns about a held out-of-range value. Fakes only; the site test (one camera to H.265, one to H.265+, then restore) is NOT_RUN and needs the owner's go. Change note docs/changes/PROVISION-H265-PROFILES-2640.md; target the 2.64 train.

## Deliverables
- Branch pilot/PROVISION-H265-PROFILES-2640 (from release/2632-all), change note docs/changes/PROVISION-H265-PROFILES-2640.md, backend and frontend tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
