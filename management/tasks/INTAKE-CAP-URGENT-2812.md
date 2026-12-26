# INTAKE-CAP-URGENT-2812 — Room for a message of danger

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-INTAKE-CAP-URGENT-2812-1 / AT-INTAKE-CAP-URGENT-2812-1:** A WhatsApp message about danger, from a number on the list, comes in and rings also when the quota of reports is full.; In a flood of WhatsApp messages about danger, once the quota is full: above 6 an hour from one number, or 30 from all of them, a further message joins an open urgent report of the same number. If there is none, or that report is already full, its text is not kept. The first of each number in an hour always comes in. One notification an hour goes out about the messages past the limit, with their count. A day later it closes by itself, and a message about that may come.

## Deliverables
- docs/changes/INTAKE-CAP-URGENT-2812.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
