# SHIFT-HANDOVER-2640 — Shift summary and handover: one screen for the change of shift (summary tiles, handover notes and open items, acknowledgement, history)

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
- **R-SHIFT-HANDOVER-2640-1 / AT-SHIFT-HANDOVER-2640-1:** Live > Shift (#/live/shift, reports.shift, behind the reports.shift.enabled switch, default off): the summary of a period (previous shift / current shift / 24 h / a handover from the history) as one tile per offered section (tickets, alarms, live incidents, doors, devices, temperature, elevators, generator), counts only by the reader's own rights, never stored; the latest handover (notes, open items, items closed, who read it) with an acknowledgement (never the author's own, idempotent, audited); End shift sends a start choice (since the last handover - at most 72 h back, clamped and said so - or 8/12/24 h; the server computes the instant) with notes (2000, fixed-height field), open items (10 x 200, 5 rows a page), every carried item handed on or closed (422 otherwise), 409 when a newer handover was written meanwhile, 409 for a second handover by the same author within 60 s, 409 for a shift under a minute; the handovers' free text (history, one handover, end shift, acknowledge) needs reports.shift at the installation - a floor-bound holder gets the periods and own tiles with one quiet line; history newest first, a handover's detail paged (notes, then items), nothing scrolls inside a sheet; the tab's orange dot per reader while the latest handover waits for that reader (72 h); the card lists every reader with the time; the screen polls only /current, the summary is re-read only for a new window; reports.shift.read audited once per user and window, shift.handover.view once per user and handover; a past window says 'at the end of the shift', never 'now' (Hebrew and English); text cleaning drops bidi controls, isolates, C1 and invisible format characters and maps line/paragraph separators to LF; settings under Settings > Security (system.configure: switch, default 8/12/24 h, history kept 30..1095 days); server-side authorization on every route (404 while off, audited 403), audit rows ids/counts only; UTC stored, labels in the installation zone; Hebrew RTL and English; migration 0236 (confirmed in the 2.64 train); change note docs/changes/SHIFT-HANDOVER-2640.md.

## Deliverables
- Branch pilot/SHIFT-HANDOVER-2640, change note docs/changes/SHIFT-HANDOVER-2640.md, migration 0236_shift_handovers.sql (number confirmed in the 2.64 train), backend tests/test_shift_handover_2640.py, unit spec tests/unit-shift-handover-2640.spec.ts, evidence spec tests/evidence-shift-handover-2640.spec.ts, shots docs/evidence/SHIFT-HANDOVER-2640/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
