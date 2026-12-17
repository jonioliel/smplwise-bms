# TENANTS-WA-AUDIT-FLAKE — test_tenants_wa_2690 met 'database is locked' under the runner's load (full gate run 1 of 2.69): a deterministic wait and a 20-run proof

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** qa | **Hardware:** False

**Dependencies:** TENANTS-WA-2690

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
- **R-TENANTS-WA-AUDIT-FLAKE-1 / AT-TENANTS-WA-AUDIT-FLAKE-1:** The audit / ledger writes of the residents' WhatsApp tests never meet 'database is locked' under load: the test waits for the sender thread deterministically (no sleep), and 20 runs under load pass; no product change unless a real lock defect is found (then a regression test first).

## Deliverables
- Test only: smplwise_vms/backend/tests/test_tenants_wa_2690.py (test_a_failed_job_whose_outcome_cannot_be_written_logs_no_provider_text waits for the worker loop's own log line through a logging handler and an event, no sleep), on the 2.70 train at ac6a1de5a; docs/changes/RELEASE-2700-TRAIN.md section 3

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
