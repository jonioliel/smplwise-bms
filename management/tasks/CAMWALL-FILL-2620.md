# CAMWALL-FILL-2620 — The computer camera wall: tiles that fill the screen, a full last row, pages of 56 / 64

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
- **R-CAMWALL-FILL-2620-1 / AT-CAMWALL-FILL-2620-1:** On a computer the camera wall's tiles fill their cells (4:3 to 21:9) with no empty side space while the new setting ui.wall_fill_screen is true (default); auto columns keep the last row full or one tile short and pick the largest tile within that; 56 and 64 per page can be chosen while the live-stream limit covers them; the controls' row starts at the right; media.wall_stills_above defaults to 64 (was 48); phone grid and kiosk unchanged; merged into the 2.62.0 train (release/2620-all), change note docs/changes/CAMWALL-FILL-2620.md.

## Deliverables
- Branch pilot/CAMWALL-FILL-2620, change note docs/changes/CAMWALL-FILL-2620.md, backend test_camwall_fill_2620, unit and evidence specs

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
