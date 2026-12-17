# TENANTS-ANSWERS-A-2690 — Tenant Relations: the owner's answers of 16.12, part A - the gate's join limits, timeouts and tracking table, invitation rules, residents' WhatsApp inbound off by default, WhatsApp reminders, the page name and logos, waiting phones, the administrator's one-time join code, the app name

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-GATE-2690, TENANTS-LINK-2690, TENANTS-WA-2690, TENANTS-PAGE-2690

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
- **R-TENANTS-ANSWERS-A-2690-1 / AT-TENANTS-ANSWERS-A-2690-1:** Every new setting is a row of Settings > Tenant Relations with its default, range and owner (gate.join_per_10min 20, gate.join_per_day 100, gate.tracking_size 20000 and gate.tracking_full, gate.request_ms / gate.slow_request_ms / gate.upload_s, invite.per_card_day 1, invite.resend on, page.name, page.show_* logos, pairing.pending_max 3, messages.whatsapp_inbound off, messages.whatsapp_reminders off); a commercial or mixed site's invitation needs the marketing consent; the opt-out word is honoured first and a resident's WhatsApp message reaches no ticket while inbound is off; the system administrator's one-time join code (six digits, 30 minutes, one live code per number, used once, logged, never sent by WhatsApp) for a number that refused WhatsApp passes the per-user reveal window; the page's assets match the gate's file-name route; the residents' app is named SmplWise Resident. Migration 0250 (tenant_join_codes). Change note docs/changes/TENANTS-ANSWERS-A-2690.md.

## Deliverables
- Branch pilot/TENANTS-ANSWERS-A-2690 (cut from release/2690-all at 872f55cd5), migration 0250_tenants_join_codes.sql, change note docs/changes/TENANTS-ANSWERS-A-2690.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
