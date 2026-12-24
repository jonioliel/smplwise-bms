# WATER-BILL-WORDS-2800 — The page of a water bill says what the bill is now, in both languages

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** BILL-PAPER-WATER-2800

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
- **R-WATER-BILL-WORDS-2800-1 / AT-WATER-BILL-WORDS-2800-1:** A bill that was issued, sent or paid is never called a draft; a draft and a cancelled bill say so beside the number; On an English screen the title of the bill and its note are in English

## Deliverables
- frontend/src/water/billing-format.ts
- frontend/src/screens/water/page-bills.ts
- docs/changes/WATER-BILL-WORDS-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
