# CLEAN-TEXT-2660 — Small text-safety fixes: an unknown browser family is one fixed word, and the whole secret leaves logs and stored text

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-CLEAN-TEXT-2660-1 / AT-CLEAN-TEXT-2660-1:** An unknown User-Agent gives the one fixed word 'other' (known families come out as before), so outside text no longer reaches the service-request links' device key or the sessions lists; the redacted log export and the other scrubbers remove the whole URL user part up to its last @ and a whole quoted secret past escaped quotes, keeping everything the old rules removed. Change note docs/changes/CLEAN-TEXT-2660.md.

## Deliverables
- Branch pilot/CLEAN-TEXT-2660, change note docs/changes/CLEAN-TEXT-2660.md, services/ha_user_auth.py, services/log_export.py, tests/test_clean_text_2660.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
