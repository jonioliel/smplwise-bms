# ADDON-OPTION-TEXT — The description of the tickets_public option also mentions the residents' gate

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
- **R-ADDON-OPTION-TEXT-1 / AT-ADDON-OPTION-TEXT-1:** The add-on option description of tickets_public mentions the residents' gate as well, in every language file the add-on ships; no behaviour change; target version 2.72.

## Deliverables
- A small branch, the text change, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
