# TEXTS-FLAKES-2660 — Counted texts read right for one (and two in Hebrew), Latin ligatures in the fallback PDFs, and tests that failed once

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-TEXTS-FLAKES-2660-1 / AT-TEXTS-FLAKES-2660-1:** Counted texts read right for one, and for two in Hebrew, in both languages and in the server's texts (notifications, errors, PDF and CSV labels, the Frigate summary, the counted lines of 2.64.1's reports), with a guard (scripts/count_forms_check.mjs); Latin ligatures stay whole in the fallback PDFs; the alarm checklist and the header are measured only when they can be; the schedules bulk test waits for the card; ten evidence specs use the one-step form. The i18n keep ratchet is 950 together with REPORTS-ACCESS-2660. Change note docs/changes/TEXTS-FLAKES-2660.md.

## Deliverables
- Branch pilot/TEXTS-FLAKES-2660, change note docs/changes/TEXTS-FLAKES-2660.md, scripts/count_forms_check.mjs, unit-count-forms-2660.spec.ts, unit-one-step-route-2660.spec.ts, tests/test_count_forms_2660.py, tests/test_pdf_ligatures_2660.py, the six security-alarm ready baselines re-taken

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
