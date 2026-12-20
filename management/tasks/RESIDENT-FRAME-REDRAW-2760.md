# RESIDENT-FRAME-REDRAW-2760 — Residents' page: the frame and the other tabs update only what changed, like committee mode (target 2.76)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TENANTS-COMMITTEE-MODE-REDRAW-2750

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
- **R-RESIDENT-FRAME-REDRAW-2760-1 / AT-RESIDENT-FRAME-REDRAW-2760-1:** The residents' page frame (header, banner, bottom bar) and every tab other than committee mode update only the parts whose data changed on an answer of me, a language change, a tab change or a poll, instead of drawing the whole page; focus, typed text and open confirm steps survive, and a press in flight on the header or the bottom bar during a drawing is applied exactly once; the entry stays within its size cap; unit test and evidence specs (phone and desktop); change note. Target version 2.76

## Deliverables
- frontend/src/resident/app.ts and the tabs' views, their unit and evidence specs; docs/changes/RESIDENT-FRAME-REDRAW-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
