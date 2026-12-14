# KIOSK-WALL-2641 — The kiosk wall and the wall display make room on a device short of decoding, and a camera that was away comes back

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** WALL-PERF-2640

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
- **R-KIOSK-WALL-2641-1 / AT-KIOSK-WALL-2641-1:** The kiosk wall and the wall display use the camera wall's mechanism while they turn pages by themselves: on a device short of decoding the plain look first, then fewer live tiles with refreshing stills, and the way back without a press; a tile never shows another camera's picture under its name; a camera away for more than a minute comes back by itself and is asked for at most 12 times an hour; the main wall behaves as before. Change note docs/changes/KIOSK-WALL-2641.md.

## Deliverables
- Branch pilot/KIOSK-WALL-2641, change note docs/changes/KIOSK-WALL-2641.md, screens/wall-shortage.ts, unit-kiosk-wall-2641.spec.ts, evidence-kiosk-wall-2641.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
