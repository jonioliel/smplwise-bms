# PAGE-ACCESS-2770-SWEEP — Page access: the recorder and camera choice holds everywhere on the server

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** PAGE-ACCESS-2770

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
- **R-PAGE-ACCESS-2770-2 / AT-PAGE-ACCESS-2770-SWEEP-1:** No read, write, socket, message, report or cached answer gives a limited person anything of a recorder that is closed to him or of a camera outside his views; a person without a choice gets exactly what he had

## Deliverables
- smplwise_vms/backend/smplwise/services/page_sources.py
- smplwise_vms/backend/smplwise/services/health_for_reader.py
- docs/changes/PAGE-ACCESS-2770-SWEEP.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
