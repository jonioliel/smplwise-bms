# RING-DURING-READ-2820 — A ring is not lost while the list of calls is being read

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
- **R-RING-DURING-READ-2820-1 / AT-RING-DURING-READ-2820-1:** A ring that came exactly while the screen was reading the list of calls could appear up to 20 seconds late, or not at all. Now the screen reads the list again at once.; When a read of the list of calls hangs or fails, the ring no longer waits a minute: the screen tries again after a few seconds.; Privacy: whoever pressed "answer" and left the screen before the talk opened is not left with an open microphone. No microphone opens for a call that has already ended either.; Two calls, on every screen but the home screen: when a second call is answered, the first talk is closed first. As long as the microphone is open at another station, the screen says so with the name of the station, and "disconnect" is beside it.; A double press on "answer" sends one answer.; On the home screen the second call appears only after the first one has ended.; If one entrance rings while you talk to another through "Talk to the entrance", the station's window or another tab, end the open talk first and then answer.

## Deliverables
- docs/changes/RING-DURING-READ-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
