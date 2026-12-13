# WHATS-NEW-2640 — A "What's new" card that really fills: the update screen's notes from the bundled changelog (no network)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P3 | **Status:** REVIEW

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
- **R-WHATS-NEW-2640-1 / AT-WHATS-NEW-2640-1:** Settings › Updates shows the running version's own notes (version, day, summary, the lines grouped as new / improved / fixed) taken from the add-on's bundled CHANGELOG.md, read locally from its head (bounded size and length, cached), robust to the changelog's past forms ("Hebrew - English" bullets, labelled pairs, "English / Hebrew", single-language lines) and to malformed input (never an error of the state route); while an update is offered, the newer versions the bundled file carries up to the store's latest, otherwise one line saying their details come with the update - no network, no infrastructure call; the reader's language with the other one as a fallback, plain text without internal row ids or markdown, long lists folded behind "עוד" (no scrolling inside the card), RTL; the release_notes 2 MB cap reads the file's head instead of refusing it (the running version's [platform-restart] marker kept); change note docs/changes/WHATS-NEW-2640.md.

## Deliverables
- Branch pilot/WHATS-NEW-2640, change note docs/changes/WHATS-NEW-2640.md, backend services/whats_new.py and tests/test_whats_new_2640.py (fixtures tests/fixtures/whats_new_2640/), unit spec tests/unit-whats-new-2640.spec.ts, evidence spec tests/evidence-whats-new-2640.spec.ts, shots docs/evidence/WHATS-NEW-2640/

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
