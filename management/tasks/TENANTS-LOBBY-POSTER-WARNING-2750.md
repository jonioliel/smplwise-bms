# TENANTS-LOBBY-POSTER-WARNING-2750 — Lobby poster: the old-posters warning stays until a manager marks the posters as replaced

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-LOBBY-QR-2750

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
- **R-TENANTS-LOBBY-POSTER-WARNING-2750-1 / AT-TENANTS-LOBBY-POSTER-WARNING-2750-1:** After the building's link is replaced, the warning that the posters printed before open nothing stays in the link dialog until a manager with the right marks the posters as replaced at every entrance (a separate POST, audited, content-free); opening or loading the print view or the PDF no longer clears it; tests for the mark, for another building not touching it, and for the warning surviving a print view; Hebrew and English words through the catalog; evidence at three sizes; change note

## Deliverables
- services/tenants/lobby_poster.py, routers/tenants_link.py, the link dialog (frontend/src/tenants/), their tests; docs/changes/TENANTS-LOBBY-POSTER-WARNING-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
