# TENANTS-WA-2690 — Tenant Relations: the two WhatsApp uses on the shared number - share, code allowance, consent basis

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-CORE-2690

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "balanced",
  "review": "deep",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-WA-2690-1 / AT-TENANTS-WA-2690-1:** Uses tenants.codes and tenants.messages join the use mapping and resolve, when unmapped, to the notifications then the tickets number. tenants.messages takes at most its share (default 50 %) of the number's hourly and daily budget, also under parallel senders; urgent ignores the share, never the number's ceiling; a pairing code goes ahead of queued broadcasts, has its own allowance and is cancelled when it could not leave in two minutes; a message goes only to a card with consent; the handlers' allow-list behaves as today for every other use. Interface services/tenants/wa.py: send_code, send_message. No migration. Design: docs/changes/CR-TENANTS-2690.md. Change note docs/changes/TENANTS-WA-2690.md.

## Deliverables
- Branch pilot/TENANTS-WA-2690, change note docs/changes/TENANTS-WA-2690.md, tests/test_tenants_wa_2690.py; the existing pacing and messaging-account tests stay green; areas: services/tenants/wa.py, smallest change in services/messaging_accounts.py (per-use share), messaging-channel settings card texts; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
