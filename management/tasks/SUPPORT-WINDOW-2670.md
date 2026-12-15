# SUPPORT-WINDOW-2670 — A support window for the installer: time-limited access that closes by itself

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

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
- **R-SUPPORT-WINDOW-2670-1 / AT-SUPPORT-WINDOW-2670-1:** A system administrator opens a support window for one installer for two hours, a day or a week (one open window at a time, never extended or reopened): a temporary product user with a one-time link. Everything outside a short fixed list (the installer's own page: health checks, recorders, the cameras' state, video service, storage, versions; optionally the live picture and a redacted diagnostics file, each only when ticked) is refused centrally on every request and socket and written to the audit log. The window ends at its end time on a clock-safe count, by the manager or the installer at once, and at start-up after a long stop; a restore never opens one; the manager sees a short summary. Nothing changes until a window is opened. Migration 0241. Change note docs/changes/SUPPORT-WINDOW-2670.md.

## Deliverables
- Branch pilot/SUPPORT-WINDOW-2670, change note docs/changes/SUPPORT-WINDOW-2670.md, migrations/0241_support_windows.sql, services/support_windows.py, services/support_technical.py, routers/support_window.py, components/support-window-card.ts, arx/arx-support.ts, tests/test_support_window_2670.py, evidence-support-window-2670, pixel-support-window-2670, unit-support-window-2670

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
