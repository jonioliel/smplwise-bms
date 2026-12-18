# TENANTS-PRIVACY-FORMER-TENANT — Tenant Relations: the management records a copy request for a former resident (card removed, not yet purged)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-TENANTS-PRIVACY-FORMER-TENANT-1 / AT-TENANTS-PRIVACY-FORMER-TENANT-1:** A holder of tenants.manage on the card's building records a copy request on behalf of a former resident whose card was removed and is not yet purged (today the card search and the record route read live cards only); the rules of TENANTS-PRIVACY-ON-BEHALF apply (attested, channel, log and audit, the limits, another manager hands the copy over); how a former resident without the residents' page receives the copy is decided first (an owner question); a purged card stays refused; no erasure request through this path; Hebrew and English, no scrolling.

## Deliverables
- A branch of its own after the owner's answer on the delivery of the copy; tests first; change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
