# STUDIO-ISO-SMALL-SCREENS-2730 — Studio: level 2's overview cutaway keeps the room clear from the perspective preset on the tablet and the phone

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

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
- **R-STUDIO-ISO-SMALL-SCREENS-2730-1 / AT-STUDIO-ISO-SMALL-SCREENS-2730-1:** The studio evidence assertion added by STUDIO-ISO-WALL-SEGMENT-2730 (no full-height run in front of the room from the iso and the perspective presets) holds on desktop, tablet and phone, three repeats each; either the product's perspective cutaway or camera is fixed on small stages, or the assertion is narrowed to the presets it is specified for with the reason in the change note; the iso preset and the desktop are unchanged; red first. Blocks 2.73.

## Deliverables
- A branch on top of STUDIO-ISO-WALL-SEGMENT-2730, the fix or the narrowed assertion, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
