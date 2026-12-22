# PAGE-ACCESS-2770-UI — Page access: the settings screen, the marks and the shell that follows /me.page_access

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** PAGE-ACCESS-2770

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
- **R-PAGE-ACCESS-2770-UI-1 / AT-PAGE-ACCESS-2770-UI-1:** The approved mockup works against the API: load, save, cancel, 409 without losing the choice, back to the role or the permissions, add a permission; A closed page is in no menu, search, link or shortcut; its address shows the no-access page and neither loads the screen nor calls its API; One open page has no menu; a change through /me/ws applies at once, on the page the person stands on too; Saved views and recordings follow the choice; no scroll on desktop, tablet and phone; Hebrew, English, light and dark

## Deliverables
- frontend/src/page-access/*
- frontend/src/shell/page-gate.ts
- frontend/src/shell/can-open.ts
- frontend/src/shell/closed-links.ts
- docs/changes/PAGE-ACCESS-2770-UI.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
