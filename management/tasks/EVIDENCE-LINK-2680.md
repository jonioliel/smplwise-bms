# EVIDENCE-LINK-2680 — Hand an investigation file over by a temporary, protected link (off by default)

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
- **R-EVIDENCE-LINK-2680-1 / AT-EVIDENCE-LINK-2680-1:** Off until an administrator switches it on: a user with cases.share (cases.manage on the whole file and video.export on every camera of the package) packs preserved items of an investigation file into a signed package (the evidence bundle schema without internal data) and opens a temporary link served by the public listener. The recipient needs the link (token in the address fragment, only its hash stored) and a separate 8-digit single-use access code (a keyed hash) said by another channel, types a name, downloads within the link's limits and can verify the package; the sender sees every step and can withdraw the link at once, and a new code ends the device that used the old one. Links, their files and log are never in a backup. Migration 0240 (0243 on its branch). Change note docs/changes/EVIDENCE-LINK-2680.md.

## Deliverables
- Branch pilot/EVIDENCE-LINK-2680, change note docs/changes/EVIDENCE-LINK-2680.md, migrations/0240_evidence_links.sql, services/evidence_links.py, services/evidence_package.py, routers/evidence_links.py, services/tickets/public_evidence.py, evidence-links/card.ts, evidence-links/settings-form.ts, public-ticket/evidence/evidence-page.ts, tests/test_evidence_link_2680.py, tests/test_evidence_link_attacks_2680.py, evidence-evidence-links-2680, unit-evidence-links-2680

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
