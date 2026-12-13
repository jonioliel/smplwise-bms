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
- **R-WALL-PERF-2640-1 / AT-WALL-PERF-2640-1:** Nothing drawn over a live picture by the live player uses backdrop-filter (the pills keep their scrim); a wall tile that plays has no shadow where a mouse is used, and in the grid, focus and full-wall modes its picture is not clipped round - four corner caps repaint the backdrop (--sw-tile-backdrop) over its corners, the selected / focus rings are drawn above them and the tile does not move on hover; band tiles of the floors mode keep the real clip; a playing live stream is watched every 5 s for a decode shortage - WebRTC: frames arrive, under 70 % are decoded, a key frame request every 3 s or more often, no packet loss in this window or the one before; MSE: 30 % or more of the frames dropped, or a playhead slower than real time with data ahead of it in its own buffered range - and says player-decode starved after 3 such samples in a row; the wall steps only for a wall-wide shortage (half of the counted live tiles, 3 at least, within 30 s): first plain (live tiles without rounding or shadow, the chrome's glass solid: <html data-decode-lean>), then two thirds of its live tiles (never fewer than 4), the rest show their refreshing still, 20 s between steps; a step that did not help is given back and no more are taken; a tile that alone keeps saying so is marked on its quality chip and nothing is shed; after 3 quiet minutes the page gets tiles back, one step at a time (the wait doubles up to 30 minutes when the shortage returns and relaxes after 30 clean minutes; hidden time is not quiet), but never the plain look, which returns only with another page, layout or mode, a reload or the menu's key; two tile steps in a row that did not help are given back and the page then stays as it is; a page that kept at least 80 % of its cameras keeps what was learned, anything else starts fresh; MSE tiles starved as a group (3 at least, two thirds of them) while the page is fine are moved to WebRTC where the stream allows it and otherwise shown as stills; the wall's menu says so with the real number of live tiles and a key that clears both steps; a hidden tab and a lossy network are never judged. Change note docs/changes/WALL-PERF-2640.md; target 2.64.0.

## Deliverables
- Branch pilot/WALL-PERF-2640 (from release/2632-all), change note docs/changes/WALL-PERF-2640.md, frontend unit and evidence tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
