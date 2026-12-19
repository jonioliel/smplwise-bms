# TENANTS-PAY-NO-DATE-START-2730 — A new resident with no move-in date sees every period of the unit in the payments tab (the security document says otherwise)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-TENANTS-PAY-NO-DATE-START-2730-1 / AT-TENANTS-PAY-NO-DATE-START-2730-1:** A card with no move-in date starts at the month the card was created, the same as the copy; management may set an earlier date by hand; docs/security/TENANTS_RESIDENT_GATE.md section 11 matches the behaviour. Target 2.73.

## Deliverables
- A branch of its own, tests, the fix, the security document, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
