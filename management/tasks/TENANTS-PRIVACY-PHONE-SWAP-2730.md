# TENANTS-PRIVACY-PHONE-SWAP-2730 — Tenant Relations: check and close the path where a manager swaps a card's number for their own, pairs the phone and requests erasure from the app without waiting or a second manager

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** TENANTS-PRIVACY-BEHALF-HARDEN-2720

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
- **R-TENANTS-PRIVACY-PHONE-SWAP-2730-1 / AT-TENANTS-PRIVACY-PHONE-SWAP-2730-1:** Reproduce the path with a test against simulated data: a holder of the management permission replaces the number on a card with their own, pairs a phone, and requests erasure from the app; the waiting period and the second-manager rule must not be bypassed. Close the path (for example by treating a number change as a new identity for the purposes of the erase rules and by requiring the standing wait and notice); the fix is described in general terms in public documents; Hebrew and English texts if a message changes.

## Deliverables
- A branch of its own, a failing-then-passing test, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
