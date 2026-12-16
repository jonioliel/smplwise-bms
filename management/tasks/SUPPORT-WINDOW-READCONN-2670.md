# SUPPORT-WINDOW-READCONN-2670 — The installer's two read routes answer their refusal while the write lock is held; kept refusal rows written by the support window's closer (two rounds, the security review of 16.12)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** PILOT | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** SUPPORT-WINDOW-2670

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
- **R-SUPPORT-WINDOW-READCONN-2670-1 / AT-SUPPORT-WINDOW-READCONN-2670-1:** The installer's two read routes (GET /support-window/session, /support-window/technical) answer their refusal while the write lock is held; the refusal rows the lock kept out are written by the support window's closer (with `at` = the moment of the refusal), named in the log while they wait; the not_installer row is throttled to one per user in five minutes; the technical view's pause starts only with its row; the eight findings of the security review of 16.12 are closed. Files: services/support_windows.py, routers/support_window.py, main.py, audit.py (optional `at`), tests/test_support_window_2670.py, tests/test_get_routes_read_conn.py (one fixture line). Change note docs/changes/SUPPORT-WINDOW-READCONN-2670.md.

## Deliverables
- Branch pilot/SUPPORT-WINDOW-READCONN-2670 (round 1 a2a88e80c, round 2 dbcd60573), change note docs/changes/SUPPORT-WINDOW-READCONN-2670.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
