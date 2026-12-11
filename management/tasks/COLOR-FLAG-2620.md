# COLOR-FLAG-2620 — Provision-ISR sources rewrite the bad VUI colour flag (green / magenta) losslessly

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-COLOR-FLAG-2620-1 / AT-COLOR-FLAG-2620-1:** Provision-ISR live and playback go2rtc sources rewrite the stream's GBR colour description to BT.709 without re-encoding when the recorder option color_fix is auto (default, on) or on; off leaves the source as before; merged into the 2.62.0 train (release/2620-all), change note docs/changes/COLOR-FLAG-2620.md.

## Deliverables
- Branch pilot/COLOR-FLAG-2620, change note docs/changes/COLOR-FLAG-2620.md, backend test_color_flag_2620

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
