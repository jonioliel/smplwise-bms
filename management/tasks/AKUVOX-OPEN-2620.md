# AKUVOX-OPEN-2620 — The remaining open questions of the Akuvox read-only work

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-AKUVOX-OPEN-2620-1 / AT-AKUVOX-OPEN-2620-1:** Once a site's WisKey offered the capabilities read, Arx door automations do not pulse a door of a station not read yet, the acceptance page offers no pulse there (capabilities_not_read), the profiles apply re-checks the stations at apply time, and the bulk people dry run lists skipped_stations; the emergency OPEN at a station not read yet is unchanged (owner answer 10.12, Q1 = a) and the add wizard's relay test of a new device goes through, audited (owner answer 10.12, Q2 = b); merged into the 2.62.0 train (release/2620-all), change note docs/changes/AKUVOX-OPEN-2620.md.

## Deliverables
- Branch pilot/AKUVOX-OPEN-2620, change note docs/changes/AKUVOX-OPEN-2620.md, backend test_akuvox_open_*_2620, unit spec unit-akuvox-open-2620

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
