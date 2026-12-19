# TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 — Tenant Relations privacy: the erase wait counts from a card's removal, the watch week survives an upgrade, and four hardening points

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730-1 / AT-TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730-1:** An erase filed by the management for a card removed less than the wait ago still waits until removal time plus the wait and still notifies, while a card removed long ago is unaffected; a number change recorded in the log during the last seven days opens the watch week after the upgrade and after a restore; settling a request fails loudly when its revision check does not hold; an erase left open for more than 30 days shows an orange health warning; one test sends the previous-number notice through the real HTTP route and queue; the operator guide says that a restore does not bring back a removed card; red tests first. Target 2.73.

## Deliverables
- A branch on top of TENANTS-NUMBER-CHANGE-HISTORY-2730, red tests, the changes, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
