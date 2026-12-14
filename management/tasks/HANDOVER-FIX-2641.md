# HANDOVER-FIX-2641 — Site handover report: readable Hebrew camera cards, no private names or hardware addresses, no false readiness findings, grouped open issues

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** SITE-HANDOVER-2640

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
- **R-HANDOVER-FIX-2641-1 / AT-HANDOVER-FIX-2641-1:** In the Hebrew and English handover PDF no picture covers a camera card's values, no card is split between two pages and 'page X of Y' is on one line (also in the viewing report); a hardware address in a name is masked and a person's own device is never printed; a site on the default time zone has no time zone finding and a connection nobody asked is 'not checked'; the English copy is in English; the same fault on several cameras is one issue, and what is not printed is counted in words. Change note docs/changes/HANDOVER-FIX-2641.md.

## Deliverables
- Branch pilot/HANDOVER-FIX-2641, change note docs/changes/HANDOVER-FIX-2641.md, services/site_handover_issues.py, tests/test_handover_fix_2641.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
