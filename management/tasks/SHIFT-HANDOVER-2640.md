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
- **R-SHIFT-HANDOVER-2640-1 / AT-SHIFT-HANDOVER-2640-1:** Live > Shift (#/live/shift, reports.shift, behind the reports.shift.enabled switch, default off): the summary of a period (previous shift / current shift / 24 h / a handover from the history) as one tile per offered section (tickets, alarms, live incidents, doors, devices, temperature, elevators, generator), counts only by the reader's own rights, never stored; the latest handover (notes, open items, items closed, who read it) with an acknowledgement (never the author's own, idempotent, audited); End shift writes [from, now) 1 min..72 h with notes (2000), open items (10 x 200), carried items marked done, 409 when a newer handover was written meanwhile; history newest first; the tab's orange dot while a handover waits for the reader (72 h); settings under Settings > Security (system.configure: switch, default 8/12/24 h, history kept 30..1095 days); server-side authorization on every route (404 while off, audited 403), audit rows ids/counts only; UTC stored, labels in the installation zone; Hebrew RTL and English; migration 0236 provisional; change note docs/changes/SHIFT-HANDOVER-2640.md.

## Deliverables
- Branch pilot/SHIFT-HANDOVER-2640, change note docs/changes/SHIFT-HANDOVER-2640.md, migration 0236_shift_handovers.sql (provisional number), backend tests/test_shift_handover_2640.py, unit spec tests/unit-shift-handover-2640.spec.ts, evidence spec tests/evidence-shift-handover-2640.spec.ts, shots docs/evidence/SHIFT-HANDOVER-2640/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
