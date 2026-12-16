# PERSON-VALIDUNTIL-2670 — A person without an end date answers the access-control person editor and writes: valid_until (and its siblings) nullable in the response models

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-PERSON-VALIDUNTIL-2670-1 / AT-PERSON-VALIDUNTIL-2670-1:** A person without an end date (or with the access fields withheld) answers the person editor, the update, archive, unarchive and photo writes, and the access diagnostics without a response contract drift: valid_until and its sibling fields are nullable in the access-control response models (the add-on's log of 15.12); no route, service or payload change. Change note docs/changes/PERSON-VALIDUNTIL-2670.md.

## Deliverables
- Branch pilot/PERSON-VALIDUNTIL-2670, the access-control wire models, tests/test_person_validuntil_2670.py (new), change note docs/changes/PERSON-VALIDUNTIL-2670.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
