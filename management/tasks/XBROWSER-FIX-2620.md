# XBROWSER-FIX-2620 — Cross-browser fixes: the iPhone install guide under sheets, no false update card in Firefox, the WebKit ResizeObserver loop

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
- **R-XBROWSER-FIX-2620-1 / AT-XBROWSER-FIX-2620-1:** On iPhone the install guide steps aside while a sheet, dialog or the user menu is open and the page keeps room for it (0 when no card shows); Firefox shows no false update card on the first load; the home screen avoids the WebKit ResizeObserver loop; no wire, backend or settings change; merged into the 2.62.0 train (release/2620-all), change note docs/changes/XBROWSER-FIX-2620.md.

## Deliverables
- Branch pilot/XBROWSER-FIX-2620, change note docs/changes/XBROWSER-FIX-2620.md, unit and evidence specs

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
