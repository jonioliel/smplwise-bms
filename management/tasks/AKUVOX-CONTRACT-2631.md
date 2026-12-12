# AKUVOX-CONTRACT-2631 — Arx's reading of WisKey's Akuvox door-release answer aligned with WisKey's contract of 12.12: a missing relay sample neutral, the twelve pre-send codes worded

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** AKUVOX-UNLOCK-2621, REVIEW-FIXES-2631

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
- **R-AKUVOX-CONTRACT-2631-1 / AT-AKUVOX-CONTRACT-2631-1:** An Akuvox door-release success is green only as `completed` with both relay samples known and equal; a missing sample (`relay_returned_to_initial_state` null), WisKey's own `accepted` and `completed` beside a missing sample read the neutral `received` on every door surface (backend release_level, frontend doorLevel); samples known and different stay amber; `release_unconfirmed` stays unknown with no resend; all twelve pre-send refusal codes of WisKey's contract are refused with plain vendor-neutral Hebrew/English words (the four codes shared with the Hikvision release keep their status and code and get their own words on an Akuvox station; a Hikvision station keeps its text); a Hikvision `{accepted: true}` is unchanged; target the 2.63.1 train; change note docs/changes/AKUVOX-CONTRACT-2631.md.

## Deliverables
- Branch pilot/AKUVOX-CONTRACT-2631 (from release/2631-all 3905906fe), change note docs/changes/AKUVOX-CONTRACT-2631.md, smplwise_vms/backend/tests/test_akuvox_contract_2631.py, frontend/tests/unit-akuvox-contract-2631.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
