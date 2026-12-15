# COUNT-NOUNS-2670 — A counted text names what it counts; numbers beside table words take the count form

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TEXTS-FLAKES-2660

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
- **R-COUNT-NOUNS-2670-1 / AT-COUNT-NOUNS-2670-1:** A counted Hebrew text whose count of one has no noun writes its noun or reads as 'label: number' (20 frontend and 4 server texts rewritten; the rest are reviewed in contracts/count_bare_reviewed.json with what each counts); a number beside a word looked up by key, a number written as an expression and plural helpers of their own take the count form (the shared oneOr in i18n/core.ts); the guards scripts/count_forms_check.mjs and tests/test_count_nouns_2670.py find a bare count and a stale reviewed entry. Change note docs/changes/COUNT-NOUNS-2670.md.

## Deliverables
- Branch pilot/COUNT-NOUNS-2670 (from pilot/TEXTS-FLAKES-2660 760979bc5), change note docs/changes/COUNT-NOUNS-2670.md, contracts/count_bare_reviewed.json, scripts/count_forms_check.mjs, i18n/core.ts oneOr, tests/test_count_nouns_2670.py, unit-count-nouns-2670, tests/fixtures/health_report_char_2450.json (re-recorded)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
