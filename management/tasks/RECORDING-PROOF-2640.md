# RECORDING-PROOF-2640 — Recording proof: a nightly check per camera (gaps, days kept against a target), a morning alert, a monthly certificate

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
- **R-RECORDING-PROOF-2640-1 / AT-RECORDING-PROOF-2640-1:** Every night after the check hour (default 04:00, Asia/Jerusalem day) each camera's yesterday is read once, read-only, one camera per 15 s pass: gaps above the threshold (30 min) on a continuous camera or a day without any recording on an event camera, and the days kept against the target (14, per site or camera); a busy, silent, partial or unsupported recorder gives unknown (never no gaps); an alert through the recording.proof notification source (managers by default, editable), an orange health warning (no banner), a card on the storage screen, settings in Health and jobs, the recording section of the building report and the monthly certificate PDF (reports.building); change note docs/changes/RECORDING-PROOF-2640.md.

## Deliverables
- Branch pilot/RECORDING-PROOF-2640, change note docs/changes/RECORDING-PROOF-2640.md, backend tests/test_recording_proof_2640.py, unit spec tests/unit-recording-proof-2640.spec.ts, evidence spec tests/evidence-recording-proof-2640.spec.ts, shots docs/evidence/RECORDING-PROOF-2640/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
