# WEBRTC-REACH-2590 — WebRTC from outside the site: the diagnosis, the player's fallback to MSE, a TURN design note

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** DONE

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
- **R-WEBRTC-REACH-2590-1 / AT-WEBRTC-REACH-2590-1:** WebRTC from outside the site: the diagnosis, the player's fallback to MSE, a TURN design note; released in 2.59.0 (release/2590-all, tag v2.59.0 = 34fcb7918), change note docs/changes/WEBRTC-REACH-2590.md.

## Deliverables
- Branch pilot/WEBRTC-REACH-2590, change note docs/changes/WEBRTC-REACH-2590.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
