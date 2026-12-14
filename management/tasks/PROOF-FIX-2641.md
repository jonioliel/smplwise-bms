# PROOF-FIX-2641 — Recording proof: the strict check for cameras that record around the clock, one alert per cause, the first night, still filling

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RECORDING-PROOF-2640, RECORDING-CERT-2650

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
- **R-PROOF-FIX-2641-1 / AT-PROOF-FIX-2641-1:** A camera gets the weaker events check only when nothing speaks for continuous recording, and the nights that had only that check are counted in the screen, the certificate and the building report; one cause on a recorder is one alert, an update from 2.64.0 joins the open ones without a push; a new version's first check waits for the check hour; a recorder that is still filling is neither an alert nor fine; a month without a checked night says so. No migration. Change note docs/changes/PROOF-FIX-2641.md.

## Deliverables
- Branch pilot/PROOF-FIX-2641, change note docs/changes/PROOF-FIX-2641.md, tests/test_recording_proof_fix_2641.py, evidence-recording-proof-2640 and evidence-recording-cert-2650 updated

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
