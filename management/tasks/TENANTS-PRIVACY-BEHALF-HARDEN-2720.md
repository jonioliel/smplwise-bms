# TENANTS-PRIVACY-BEHALF-HARDEN-2720 — Tenant Relations: remaining findings of review R3 on the erase-on-behalf path

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** TENANTS-PRIVACY-ON-BEHALF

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
- **R-TENANTS-PRIVACY-BEHALF-HARDEN-2720-1 / AT-TENANTS-PRIVACY-BEHALF-HARDEN-2720-1:** Close the remaining R3 findings: (M2) the block and the caps count by phone_key and not only by card_id; (M3) a backup restore in replace mode does not revive a request that was cancelled through the 'I did not ask' button; (L1) 409 refusals are logged; (L2) the hold_legacy count enters the audit; (L3) a database that ran the old 0253 version is migrated safely; (L5) erase_held is rate limited. Tests first for each finding; existing privacy tests stay green; wording stays general.

## Deliverables
- A branch of its own, tests first, change note listing each finding with its result

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
