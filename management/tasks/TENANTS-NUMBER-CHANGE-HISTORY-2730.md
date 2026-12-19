# TENANTS-NUMBER-CHANGE-HISTORY-2730 — Tenant Relations: after a card's number is changed, whoever pairs the new number must not see the previous holder's inquiries or receive the full copy

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** TENANTS-PRIVACY-PHONE-SWAP-2730

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "deep",
  "review": "deep",
  "effort": "high",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-NUMBER-CHANGE-HISTORY-2730-1 / AT-TENANTS-NUMBER-CHANGE-HISTORY-2730-1:** Once management changes the number of a card, whoever pairs the new number currently sees the previous holder's inquiries, including committee inquiries, and a copy request from the app returns the full copy. Recommended fix: hide earlier inquiries from the new number and limit the copy to what belongs to the new holder, until 7 days pass or a second manager confirms it is the same person. Tests first for the inquiry list, the committee inquiries and the copy; Hebrew and English texts; described generally in public documents; target version 2.73.

## Deliverables
- A branch of its own, tests first, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
