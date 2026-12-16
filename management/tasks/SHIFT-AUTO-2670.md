# SHIFT-AUTO-2670 — The shift summary and the camera viewing report send themselves (off by default)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** SHIFT-HANDOVER-2640, MONTHLY-REPORT-EMAIL-2650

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
- **R-SHIFT-AUTO-2670-1 / AT-SHIFT-AUTO-2670-1:** Off by default, an administrator can have the shift summary send itself by e-mail and / or WhatsApp to chosen people who may read it, when a shift is handed over or every morning at a set hour: one message per shift (a unique key kept across restarts and clock changes; a message that may have left is never sent again; up to 12 hours late it still goes out, after that the shift is marked missed), built at sending time with each recipient's own rights and language, counts only and never the handover's free text; the card shows the last result per person, and a test sends only to the person who pressed. The monthly camera viewing report gets its own mail through the monthly report's delivery (its own switch and readers, audit.read checked at every send). Migration 0242. Change note docs/changes/SHIFT-AUTO-2670.md.

## Deliverables
- Branch pilot/SHIFT-AUTO-2670, change note docs/changes/SHIFT-AUTO-2670.md, migrations/0242_shift_delivery.sql, services/shift_delivery.py, services/viewing_delivery.py, services/insights_delivery.py, routers/shift_handover.py, shift/delivery-card.ts, insights/viewing-delivery.ts, tests/test_shift_auto_2670.py, tests/test_viewing_auto_2670.py, evidence-shift-auto-2670, evidence-viewing-auto-2670, pixel-shift-auto-2670

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
