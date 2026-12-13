# VIEWING-REPORT-2640 — Camera viewing report: who watched which camera, when, how long, live or recorded, what was exported (2.64 row)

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
- **R-VIEWING-REPORT-2640-1 / AT-VIEWING-REPORT-2640-1:** A system administrator (audit.read at the installation; anyone else gets the audited 403) opens Settings > Audit log > Viewing report (#/system/audit/viewing) and sees, for a period of local days in the installation's IANA zone (today / 7 / 30 days / a range up to 366 days; 23- and 25-hour days exact), who watched which camera, when, for how long, live or recorded, and what was exported or refused - built only from the audit rows the media routers already write (live start/stop, playback start/seek/stop, synchronised groups, export create/download/delete/cancel, refusals): sessions paired by id, a running session counted until now, a session with no end row shown without a length (never guessed), an expired playback session ended at its last row (estimated); one person's overlapping windows on one camera count once, live and recorded alike; totals per person and per camera; filters by person, camera, place (site / building / floor) and kind; a person's or camera's row opens its views; CSV of the table on screen (BOM, every cell quoted, formula guard) and a printable PDF through the existing isolated report child (WeasyPrint, fpdf2 fallback). A camera the reader is denied audit.read on is left out of totals, lists and choices - a place deny hides the home-platform cameras anchored there too, and a reader with any deny does not see removed cameras; a filter naming a denied camera or place answers exactly like one naming an unknown one (an empty report and the same audited denied row); rows older than audit.retention_days are never read (the playback lookback included); a period with more than 500,000 video audit rows and a CSV of more than 50,000 rows are refused with a 422 in words; every answer is itself audited (reports.viewing.read/.csv/.pdf, ids and counts only). No migration. Scope: docs/changes/VIEWING-REPORT-2640.md; target 2.64.

## Deliverables
- Branch pilot/VIEWING-REPORT-2640, change note docs/changes/VIEWING-REPORT-2640.md, services/viewing_report*.py, routers/viewing_report.py, wire/viewing_report.py, screens/system-viewing-report.ts, tests; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
