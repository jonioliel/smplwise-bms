# I18N-SYSNOTES-2631 — Remaining system notes translation: door answers, bill notes, answer-time notes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** I18N-SYSNOTES-2630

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
- **R-I18N-SYSNOTES-2631-1 / AT-I18N-SYSNOTES-2631-1:** The remaining system notes in the reader's language, as scoped in the change note docs/changes/I18N-SYSNOTES-2631.md: the AKUVOX-UNLOCK door answer notes, the bill notes (stored as text_he + text_i18n in the sealed snapshot, shown per reader outside it) and the notes computed per request; ratchet 46 -> 15. Target: the next train after 2.63.0.

## Deliverables
- Branch pilot/I18N-SYSNOTES-2631 (cut from release/2630-all at 4f964ee0a), change note docs/changes/I18N-SYSNOTES-2631.md, tests (test_i18n_sysnotes_2630 extended, test_akuvox_unlock_2621, test_energy_billing_api, test_correlation), ratchet docs/i18n/SYSNOTES_RATCHET.json 46 -> 15

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
