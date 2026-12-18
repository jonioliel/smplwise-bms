# GATE-JOIN-LINK-SHARE — One network cannot fill a building's join window alone

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-GATE-JOIN-LINK-SHARE-1 / AT-GATE-JOIN-LINK-SHARE-1:** The join window of a building is limited per network so that a single network cannot fill it: IPv6 addresses are counted by /56, a consistency check runs between the related settings, and a health line shows the state. Tests cover IPv4, IPv6 grouping, the settings check and the health line. Done before the gate is opened at a real site.

## Deliverables
- A branch of its own, tests first, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
