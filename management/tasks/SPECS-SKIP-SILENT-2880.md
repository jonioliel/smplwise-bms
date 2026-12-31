# SPECS-SKIP-SILENT-2880 — No page spec skips itself in the gate without a written reason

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
- **R-SPECS-SKIP-SILENT-2880-1 / AT-SPECS-SKIP-SILENT-2880-1:** The specs of the permissions and of the alarm that need a server with data run in the gate, the seven specs of the invented building run in a gate on the sizes they name, a spec that needs it without the words of the gate is stopped, and every file that skips all its tests is in a group or has a written reason

## Deliverables
- docs/changes/SPECS-SKIP-SILENT-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
