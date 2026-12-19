# ADDON-OPTION-TRANSLATIONS-2730 — The add-on has no translations folder: its options show raw keys in the configuration screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** platform | **Hardware:** False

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
- **R-ADDON-OPTION-TRANSLATIONS-2730-1 / AT-ADDON-OPTION-TRANSLATIONS-2730-1:** The add-on ships translations/en.yaml and translations/he.yaml naming and describing every option in config.yaml, a test checks that every option has both, and the add-on guides point to the names shown. Target 2.73.

## Deliverables
- A branch of its own, the two files, a test, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
