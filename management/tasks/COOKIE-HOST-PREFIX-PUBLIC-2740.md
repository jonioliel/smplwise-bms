# COOKIE-HOST-PREFIX-PUBLIC-2740 — The resident gate and vendor portal cookies move to the __Host- prefix, with both names read during a transition

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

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
- **R-COOKIE-HOST-PREFIX-PUBLIC-2740-1 / AT-COOKIE-HOST-PREFIX-PUBLIC-2740-1:** As option C of docs/security/COOKIE_PREFIX_DESIGN.md: the resident gate and vendor portal set their cookies under the __Host- prefix, the old names are still read for at least 30 days and cleared when replaced, existing sessions continue without a sign-out, every cookie name that is set is in the list the cross-site check reads (a test fails when one is missing), and the Arx session cookies are unchanged; red tests first. Target 2.74.

## Deliverables
- A branch on top of COOKIE-HOST-PREFIX-2740, red tests, the change, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
