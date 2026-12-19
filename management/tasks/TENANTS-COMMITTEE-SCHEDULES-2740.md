# TENANTS-COMMITTEE-SCHEDULES-2740 — Tenant Relations 1B: schedule values exposed to the committee - one value of one schedule slot inside a bound, with undo; a sensitive item waits for a manager's approval; simulated devices only

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-COMMITTEE-SCREEN-2740, TENANTS-COMMITTEE-MODE-2740

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "deep",
  "review": "deep",
  "effort": "high",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-COMMITTEE-SCHEDULES-2740-1 / AT-TENANTS-COMMITTEE-SCHEDULES-2740-1:** An administrator exposes one value of one schedule slot (a clock time or a duration) inside a bound; exposing needs both the committee-expose permission and the schedule permission on every entity involved, and is refused for classes the product does not fully understand and for alarm, siren and lock classes. The gate routes only record a change request: they import no schedule code and answer 202 with a state, never 'done' before the applier finished. A change is checked when recorded and again when applied (seat, device, capacity, live item, fingerprint, bound, step, current value, caps). A sensitive item or approval mode waits for a manager's approval. Fail closed on every mismatch; an unknown device outcome is never retried blindly. Undo inside a configured window. All tests run against fakes; any lab step is NOT_RUN and needs the owner's explicit approval. Independent review before the merge. Change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md.

## Deliverables
- A branch of its own, migration, services, applier, routes, panels, tests against fakes, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
