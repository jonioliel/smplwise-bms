# NVR-PUSH-AUTOCONF-2620 — Arx sets a Provision-ISR recorder's alarm push itself ("Configure the recorder automatically")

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
- **R-NVR-PUSH-AUTOCONF-2620-1 / AT-NVR-PUSH-AUTOCONF-2620-1:** POST /recorders/{id}/push-setup/apply (system administrator, confirm true, the NVR writes switch on) writes the alarm server address, port, path and a 30 s heartbeat once and reads them back; refusals are audited and send nothing; the push-setup read carries writes_enabled and auto_configure; the recorder screens offer the button; merged into the 2.62.0 train (release/2620-all), change note docs/changes/NVR-PUSH-AUTOCONF-2620.md.

## Deliverables
- Branch pilot/NVR-PUSH-AUTOCONF-2620, change note docs/changes/NVR-PUSH-AUTOCONF-2620.md, backend test_nvr_push_autoconf_2620, unit and evidence specs

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
