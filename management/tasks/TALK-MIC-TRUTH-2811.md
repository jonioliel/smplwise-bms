# TALK-MIC-TRUTH-2811 — The call sheet says that the entrance hears you only while the microphone is open; a failed or finished talk lets the microphone go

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
- **R-TALK-MIC-TRUTH-2811-1 / AT-TALK-MIC-TRUTH-2811-1:** The sheet says that the entrance hears the person only while the talk is in the state talking, in Hebrew and in English; A setup of the microphone that fails stops every track and closes the audio context; A talk is closed on the user's side two seconds after its end, once

## Deliverables
- frontend/src/home/sw-home-call.ts
- frontend/src/wiskey/talk-mic.ts
- frontend/src/wiskey/talk-session.ts
- docs/changes/TALK-MIC-TRUTH-2811.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
