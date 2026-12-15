# HARDEN-2660 — The server always uses the pure Python HTTP parser; the add-on base image upgrades its packages; a generic client name for the upstream check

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
- **R-HARDEN-2660-1 / AT-HARDEN-2660-1:** The server always runs the h11 HTTP parser: the fast-network opt-in and a valid SW_UVICORN_LOOP choose only the event loop, an explicit SW_UVICORN_HTTP is ignored and logged once, and the crash guard's safe mode is unchanged; the fast-network setting text says so in Hebrew and English. The add-on image upgrades the base image's packages before ours are added. The upstream check sends a generic client name with no contact details. Change note docs/changes/HARDEN-2660.md.

## Deliverables
- Branch pilot/HARDEN-2660, change note docs/changes/HARDEN-2660.md, smplwise/__main__.py, smplwise_vms/Dockerfile, scripts/upstream_check.py, tests/test_asyncio_default_2342.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
