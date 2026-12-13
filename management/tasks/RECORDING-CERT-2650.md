# RECORDING-CERT-2650 — Recording proof stage 2: the signed monthly recording certificate per site (history, PDF, verification code and QR, automatic on the 1st)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** RECORDING-PROOF-2640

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
- **R-RECORDING-CERT-2650-1 / AT-RECORDING-CERT-2650-1:** A monthly certificate per site built only from the stage-1 nightly results: per camera the days in service, nights checked, fine days (checked, no gap and the days-kept target met), days the target was met, every gap in local time (IANA zone, DST offset marked), the oldest recording and the share of fine days; per recorder and site the same totals, floored. Not-checked and unknown days are their own counts, never fine; a camera added mid-month is judged from its first day; an excluded one is named. Signed with the installation's Ed25519 evidence key (statement + model SHA-256), a 16-character verification code and a QR code checkable offline with the public key; PDFs stored and checked byte for byte. Issued automatically on the 1st after the night check (once per month), by hand by a manager (interim for a running month), history kept; PDF in Hebrew (RTL) and English with installer branding and a plain 'how it was checked'; reading, download and verification need reports.building and are audited; an e-mail pull hook attachment() for the monthly report e-mail; change note docs/changes/RECORDING-CERT-2650.md.

## Deliverables
- Branch pilot/RECORDING-CERT-2650, change note docs/changes/RECORDING-CERT-2650.md, migration 0237 (coordinator plan 13.12), backend tests/test_recording_certificate_2650.py and tests/test_qr_code_2650.py, unit spec tests/unit-recording-cert-2650.spec.ts, evidence spec tests/evidence-recording-cert-2650.spec.ts, shots and PDF pages docs/evidence/RECORDING-CERT-2650/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
