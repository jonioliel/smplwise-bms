# I18N-FOLLOWUP-2632 — System notes follow-up: bell words, work-mobile notices, correlation texts

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** I18N-SYSNOTES-2631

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
- **R-I18N-FOLLOWUP-2632-1 / AT-I18N-FOLLOWUP-2632-1:** The follow-ups of I18N-SYSNOTES-2631 in the reader's language, as scoped in the change note docs/changes/I18N-FOLLOWUP-2632.md: the bell notification params (bell family, place included), the two work-mobile notices through the tickets display-name layer, the correlation links' labels / notes and the correlation / route policies; Hebrew readers and stored rows keep the old bytes; ratchet 15 -> 4. Target: the train that takes I18N-SYSNOTES-2631.

## Deliverables
- Branch pilot/I18N-FOLLOWUP-2632 (cut from pilot/I18N-SYSNOTES-2631 at 75fa5d07c), change note docs/changes/I18N-FOLLOWUP-2632.md, tests (test_i18n_sysnotes_2630 extended, test_correlation, test_route), ratchet docs/i18n/SYSNOTES_RATCHET.json 15 -> 4

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
