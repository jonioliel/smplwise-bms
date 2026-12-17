# TENANTS-ANSWERS-B-2690 — Tenant Relations: the owner's answers of 16.12, part B - the note of 'I paid', boards of no building, structure editors, consents and notes in the import, merging duplicate cards, the resident on a ticket, the alarm statistics' thresholds, editing canned replies, the names in the message preview

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-PAY-2690, TENANTS-MSG-2690, TENANTS-INBOX-2690, TENANTS-STRUCT-2690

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
- **R-TENANTS-ANSWERS-B-2690-1 / AT-TENANTS-ANSWERS-B-2690-1:** 'I paid' takes an optional one-line note (at most 140 characters, a card or account number refused) seen only by the treasurer and the management; a board of no building carries a site's messages (one building) or the management's 'whole complex' switch; only the management and the system administrator edit the structure (structure.editors removed); the import brings the WhatsApp and marketing consents (via import) and the note; a unit merge folds a duplicate card with the same number (structure.merge_duplicates, on), logged with both ids; a ticket from an inquiry names the resident (phone masked by the viewer's right; nothing while Tenant Relations is off); incident.stats.look_min (3) and incident.stats.look_share (50) drive the alarm statistics' 'worth checking'; canned replies are edited with their revision; messages.preview_names (off) lists the names of those who will not get a message. Migration 0251 (tenant_payment_reports.note). Change note docs/changes/TENANTS-ANSWERS-B-2690.md.

## Deliverables
- Branch pilot/TENANTS-ANSWERS-B-2690 (cut from release/2690-all at 872f55cd5), migration 0251_tenants_answers_b.sql (0250 on the branch), change note docs/changes/TENANTS-ANSWERS-B-2690.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
