# TENANTS-RESIDENT-LANG-AR-RU-2750 — Tenant Relations: the residents' page in Arabic and Russian, as languages a resident picks, loaded on demand

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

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
- **R-TENANTS-RESIDENT-LANG-AR-RU-2750-1 / AT-TENANTS-RESIDENT-LANG-AR-RU-2750-1:** The residents' page offers Arabic (right to left) and Russian beside Hebrew and English; the picked language is kept on the device; every string of the page has the two translations (a ratchet test fails on a missing key); the two packs load only when picked, so the page's first-load budget (42 KB gzip) holds; dates and numbers use the language's format; the committee mode and the notices are covered; evidence on three sizes in both languages; the translations are marked for a native review in the change note.

## Deliverables
- Language packs, the language picker, ratchet and budget tests, evidence, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
