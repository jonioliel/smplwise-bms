# WALL-PERF-2640 — Camera wall performance: no backdrop blur over live video, decode-shortage watch, the wall makes room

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
- **R-WALL-PERF-2640-1 / AT-WALL-PERF-2640-1:** Nothing drawn over a live picture by the live player or the camera tile uses backdrop-filter (the pills keep their scrim); a wall tile's live picture is not clipped round where a mouse is used - four corner caps repaint the backdrop (--sw-tile-backdrop) over its corners, the look is unchanged; a playing WebRTC stream is watched every 5 s for the decode-shortage signature (frames arrive, under 70 % are decoded, a key frame request every 3 s or more often, no packet lost) and says player-decode starved after 3 such samples in a row, a live MSE stream when its playhead freezes while the buffer grows or is thrown to the live edge 3 times in 20 s; when a quarter of a wall page's live tiles (at least 2) say so within 30 s the wall first goes plain (live tiles without rounding or shadow, the chrome's glass solid: <html data-decode-lean>), and when they say so again keeps two thirds of its live tiles (never fewer than 4), the rest show their refreshing still, a 20 s settle follows each step, the technical line of the wall's menu says so and offers to try all again; a hidden tab and a lossy network are never judged. Change note docs/changes/WALL-PERF-2640.md; target 2.64.0.

## Deliverables
- Branch pilot/WALL-PERF-2640 (from release/2632-all), change note docs/changes/WALL-PERF-2640.md, frontend unit and evidence tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
