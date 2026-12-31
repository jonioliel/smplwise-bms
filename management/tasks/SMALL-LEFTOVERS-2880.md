# SMALL-LEFTOVERS-2880 — The last row of the meter overview is whole on a wide touch screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-SMALL-LEFTOVERS-2880-1 / AT-SMALL-LEFTOVERS-2880-1:** The last row of the meter overview is whole on a wide touch screen; a name of a floor or a room that holds only signs nobody can see is no name; the link of the electricity diagram keeps its width; the installation pages give the address with `#addon` and say that the recorder is set inside Arx (`DOCS-INSTALL-SOURCE-2880.md`)

## Deliverables
- docs/changes/SMALL-LEFTOVERS-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
