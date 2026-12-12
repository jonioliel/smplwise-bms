# WISKEY-BUNDLE-2631 — WisKey signed package included in the add-on (2.63.0 row)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** WISKEY-ONECLICK-2630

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
- **R-WISKEY-BUNDLE-2631-1 / AT-WISKEY-BUNDLE-2631-1:** Owner decision 11.12: the add-on carries a bundle slot smplwise_vms/wiskey_bundled/ (NOTICE + at most one signed stable WisKey package + its checksum line), verified with the same pinned key and verifier as the manual upload; the package status API reports none / included_newer / included_same / included_older / included_blocked / invalid; one-click install of the included version goes through the existing install route (permissions, step-up, audit, restart notice); an automatic install of a newer included version at start-up is a setting, default off, never a downgrade; an invalid slot is refused with its reasons and never installed; scripts/wiskey_bundle.py places a delivered package after checksum + signature checks (never re-signs, refuses lab); release_check fails on an unverifiable slot; the card shows the included line only when it applies and nothing for an empty slot. Scope: docs/changes/WISKEY-BUNDLE-2631.md; target 2.63.0.

## Deliverables
- Branch pilot/WISKEY-BUNDLE-2631, change note docs/changes/WISKEY-BUNDLE-2631.md, scripts/wiskey_bundle.py, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
