# TENANTS-PRIVACY-NOTICE-LINK-2730 — Tenant Relations: a privacy notice link set by the manager, on the residents' sign-in screen and on the printed join page

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RESIDENT-BUNDLE-HEADROOM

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
- **R-TENANTS-PRIVACY-NOTICE-LINK-2730-1 / AT-TENANTS-PRIVACY-NOTICE-LINK-2730-1:** A manager can set a link to a privacy notice; the link appears on the residents' sign-in screen and on the printed join page. When no link is set nothing is shown. The link accepts only a safe scheme and a bounded length. The residents' page has a tight size budget: the change is measured against the cap (43,008 bytes gzip), must fit without raising it, and depends on the headroom row where needed; Hebrew and English, no scrolling.

## Deliverables
- A branch of its own, setting, both places, size measurement, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
