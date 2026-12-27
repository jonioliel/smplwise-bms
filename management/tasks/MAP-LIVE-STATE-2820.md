# MAP-LIVE-STATE-2820 — An open floor map stays true

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-MAP-LIVE-STATE-2820-1 / AT-MAP-LIVE-STATE-2820-1:** A floor map that stays up to date: on an open map a camera that fell or came back changes by itself, a new plan is offered with the key "Load the plan", and when the connection is lost the map says that it is not up to date.; A wall display, and the map of a floor that had no plan, load a new plan by themselves.; A camera that fell is shown as offline, on the map, in the list and on the home screen, after 2 to 3.5 minutes. A camera that came back is shown as available within about a minute and a half.

## Deliverables
- docs/changes/MAP-LIVE-STATE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
