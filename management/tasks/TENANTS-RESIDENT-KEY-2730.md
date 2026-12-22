# TENANTS-RESIDENT-KEY-2730 — Tenant Relations: a separate signing key for the residents' app, and the first package on the download page

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-TENANTS-RESIDENT-KEY-2730-1 / AT-TENANTS-RESIDENT-KEY-2730-1:** The residents' app is signed with its own key, separate from the other app keys, and its first package appears on the download page with its checksum. Creating the key needs the owner's explicit approval, so the row waits for it: until then it stays BACKLOG, the key is never created by an agent, and nothing secret enters the repository.

## Deliverables
- A branch of its own, the download-page change, a documented key procedure, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.

## Blocker
two USB copies of the key, then the first package
