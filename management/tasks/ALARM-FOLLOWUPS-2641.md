# ALARM-FOLLOWUPS-2641 — The incident pill covers nothing of the first row, the live event mode is out of the entry chunk, tokens for the procedure's px literals

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** ALARM-PROCEDURE-2660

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
- **R-ALARM-FOLLOWUPS-2641-1 / AT-ALARM-FOLLOWUPS-2641-1:** The incident pill covers nothing of the page's first row (Hebrew and English; 1024-1920 px, tablet and phone; tabs and dropdown placements); with no incident open the layout is what it was. Change note docs/changes/ALARM-FOLLOWUPS-2641.md.
- **R-ALARM-FOLLOWUPS-2641-2 / AT-ALARM-FOLLOWUPS-2641-2:** The live event mode's words, calls and station jump are not in the entry chunk (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY) and the jump behaves as before; the entry is inside the budget with a 5 % margin.
- **R-ALARM-FOLLOWUPS-2641-3 / AT-ALARM-FOLLOWUPS-2641-3:** The design ratchet's px-literal count is at or below 25527 (procedure-panel.ts, procedures-editor.ts and investigate-incidents.ts read tokens) with no visible change.

## Deliverables
- Branch pilot/ALARM-FOLLOWUPS-2641, change note docs/changes/ALARM-FOLLOWUPS-2641.md, layout-alarm-pill-2641.spec.ts, evidence-alarm-jump-chunk-2641.spec.ts, unit-alarm-followups-2641.spec.ts, pictures docs/evidence/alarm-followups-2641/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
