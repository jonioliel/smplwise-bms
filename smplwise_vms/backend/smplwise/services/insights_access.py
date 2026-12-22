"""CR-INSIGHT215: who may have which section of the monthly building report. One place for the HTTP route (the preview and the PDF) and for the
scheduled delivery, so a message and a download never say different things to the same person.

A section needs the read permission of its own module (plus its insight switch where it has one) and is otherwise omitted with a reason.
The generator section has two parts since slice 3: the alerts (`generator.view`, as before) and the run counts and hours (owner answer 262:
visible to whoever may read the building report; the installation can narrow it to the generator's own viewers or switch it off in the settings,
`report.generator_runs`)."""
from __future__ import annotations

import sqlite3
from typing import Any, Callable

from ..rbac import INSTALLATION, Principal, authorize, permissions_anywhere
from . import insights_common as ic

SECTION_PERMISSION = {"energy": "energy.view", "elevators": "devices.read", "temperature": "devices.read", "generator": "generator.view",
                      "cameras": "events.read", "doors": ic.READ, "waste": ic.READ,
                      "recording": ic.REPORT,  # RECORDING-PROOF-2640: whoever may read the building report may read the recording proof
                      # MONTHLY-REPORT-EMAIL-2650: each new section is its own module's read permission, installation-wide (the report has no
                      # place filter): the water meters, the live incidents and the camera / recorder availability. The costs section is
                      # gated per claim below (tickets.costs.view on the ticket's place, services/tickets/costs_report.visible_rows).
                      "water": "water.view", "incidents": "events.read", "uptime": "events.read"}
SECTION_SWITCH = {"doors": ic.SW_DOORS, "waste": ic.SW_WASTE}


def _module_off(conn: sqlite3.Connection, section: str) -> bool:
    """MONTHLY-REPORT-EMAIL-2650: a section whose module is switched off says so (`module_off`), before any permission is looked at."""
    if section == "water":
        from . import water_settings

        return not water_settings.enabled(conn)
    if section == "incidents":
        from . import incidents

        return not incidents.module_on(conn)
    return False


def generator_parts(conn: sqlite3.Connection, principal: Principal) -> tuple[bool, bool]:
    """(alerts, runs): which parts of the generator section the principal gets."""
    alerts = authorize(conn, principal, SECTION_PERMISSION["generator"], INSTALLATION).allowed
    mode = ic.load(conn)["report"]["generator_runs"]
    runs = mode == "report_readers" or (mode == "generator_viewers" and alerts)
    return alerts, runs


def section_gate(conn: sqlite3.Connection, principal: Principal) -> Callable[[str], str | None]:
    anywhere = set(permissions_anywhere(conn, principal))

    def allowed(section: str) -> str | None:
        if section in ("tickets", "costs"):
            from .tickets import access as ta

            if not ta.module_on(conn):
                return "module_off"
            if section == "costs":  # MONTHLY-REPORT-EMAIL-2650: amounts are for tickets.costs.view holders only (and each claim is gated again)
                from .tickets.costs import COSTS_VIEW

                return None if ta.VIEW in anywhere and COSTS_VIEW in anywhere else "not_permitted"
            return None if ta.VIEW in anywhere else "not_permitted"
        if section in SECTION_SWITCH and not ic.switch_on(conn, SECTION_SWITCH[section]):
            return "switch_off"
        if _module_off(conn, section):
            return "module_off"
        if section == "generator":
            return None if any(generator_parts(conn, principal)) else "not_permitted"
        if section == "recording":
            from . import recording_proof

            if not recording_proof.load(conn)["enabled"]:
                return "no_data"  # REPORTS-FLAKES-2641: the proof has no insight switch of its own; off = nothing measured, an empty section
        perm = SECTION_PERMISSION.get(section)
        if perm is None or not authorize(conn, principal, perm, INSTALLATION).allowed:
            return "not_permitted"
        return None

    return allowed


def build_args(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    """The keyword arguments of building_report.build() that depend on who asks. REPORTS-SCOPE-2660: `hidden_cameras` = the cameras a deny of
    the report right takes away from him (services/access.denied_cameras); the recording section leaves them out and says how many.
    REPORT-MORE-2670 (REPORTS-SCOPE-2660 question 2): `hidden_event_cameras` = the same for the cameras and availability sections, which name
    cameras too: a deny of their own permission (`events.read`) or of the report's - he needs both to read them.
    PAGE-ACCESS-2770-SWEEP: `hidden_recorders` = the recorders his recorder choice closes, for the same two sections; `hidden_incidents` = the
    live incidents that started at a camera or a recorder closed to him."""
    from .access import denied_cameras
    from .incidents import closed_sources
    from .page_sources import Sources

    sources = Sources(conn, principal)

    return {"allowed": section_gate(conn, principal), "generator_parts": generator_parts(conn, principal),
            "hidden_cameras": denied_cameras(conn, principal, SECTION_PERMISSION["recording"]),
            "hidden_event_cameras": denied_cameras(conn, principal, SECTION_PERMISSION["uptime"], ic.REPORT),
            "hidden_recorders": sources.closed_recorders(SECTION_PERMISSION["uptime"]) | sources.closed_recorders(ic.REPORT),
            "hidden_incidents": frozenset(closed_sources(conn, principal))}
