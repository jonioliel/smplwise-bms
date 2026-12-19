# TENANTS-COMMITTEE-MODE-2740 — Tenant Relations 1B: committee mode on the residents' page - inquiries addressed to the committee, approval of payment reports, a message to the building; a separate part loaded only for a committee member, with its own size cap

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-COMMITTEE-SCREEN-2740, RESIDENT-BUNDLE-HEADROOM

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
- **R-TENANTS-COMMITTEE-MODE-2740-1 / AT-TENANTS-COMMITTEE-MODE-2740-1:** A new route family on the residents' gate. The committee seat is read from the database on every request (module and gate on, setting on, live membership, approved device); when any is missing every committee route answers the same uniform not-found as an unknown route; without a session 401. A member handles only inquiries addressed to the committee of their own building and never an item of their own unit; writes are idempotent and a stale revision is a 409. A message from the phone goes to the whole building only, never urgent, inside the daily cap, after a preview. No answer carries a phone number and nothing of committee mode is kept offline. The committee part is a separately loaded chunk requested only for a member; the entry stays within its size cap and the chunk within its own cap, confirmed by the first measurement. Committee screens do not scroll at 360x640. A security section is added to the gate security document and an independent review precedes the merge. Change note docs/changes/TENANTS-COMMITTEE-MODE-2740.md.

## Deliverables
- A branch of its own, migration (additive), gate services and routes, the committee chunk, tests, security section, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
