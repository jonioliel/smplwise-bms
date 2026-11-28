# FIX-SECURITY2-2570 — Second deep review security / admin fixes SA2-03, SA2-04, SA2-05 b / c: branding cards closed until read, audited hand-written refusals with a ratchet, passkey ceremony tests and arx fixture group run

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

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
- **R-FIX-SECURITY2-2570-1 / AT-FIX-SECURITY2-2570-1:** Second deep review security / admin fixes SA2-03, SA2-04, SA2-05 b / c: branding cards closed until read, audited hand-written refusals with a ratchet, passkey ceremony tests and arx fixture group run; merged into the 2.57.0 train, change note docs/changes/FIX-SECURITY2-2570.md.

## Deliverables
- Branch pilot/FIX-SECURITY2-2570, change note docs/changes/FIX-SECURITY2-2570.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
