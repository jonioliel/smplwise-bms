# BILL-ONE-WORD-2810 — One word for the bill, and a name of its own for the group of meters

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** BILL-WORDS-CLEAR-2800, WATER-BILL-WORDS-2800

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
- **R-BILL-ONE-WORD-2810-1 / AT-BILL-ONE-WORD-2810-1:** The owner approved the pictures of today and after; The document is called by one Hebrew word on the electricity and water pages, the customer card, the printed paper, the notifications and the server's answers; The group of meters has its own name, and ids, routes, permissions and sums are unchanged

## Deliverables
- frontend/src/shell/nav.ts
- frontend/src/water/i18n.ts
- frontend/tests/unit-bill-one-word-2810.spec.ts
- smplwise_vms/backend/tests/test_bill_one_word_2810.py
- docs/changes/BILL-ONE-WORD-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
