# ME-SNAPSHOT-WAIT-2880 — A page answers while a slow recorder is asked for many pictures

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
- **R-ME-SNAPSHOT-WAIT-2880-1 / AT-ME-SNAPSHOT-WAIT-2880-1:** The place of the wait is found, and /me answers within a second while 128 pictures of a slow recorder are asked for, ten times in a row on the quiet test server

## Deliverables
- docs/changes/ME-SNAPSHOT-WAIT-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
