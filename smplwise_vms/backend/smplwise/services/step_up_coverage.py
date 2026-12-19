"""TENANTS-STEPUP-NO-MFA-WARNING-2750 (the re-check of F6, finding S4, residual risk R1 of docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md):
while step-up is on, a caller with no method to prove with - no authenticator code, passkey that counts or phone key
(`step_up.methods_of`) - is never asked (`step_up.not_applicable`: `no_method`), on every gated change of the system. This module names
the people that concerns, for the orange health check `step_up_methods` (services/health_report.step_up_methods_check):

* the administrators - a holder of any permission of `step_up.GATED_PERMISSIONS` (settings, users and permissions: the gate of
  rbac.require()), at any scope;
* the management users - a holder of a permission a route passes to `step_up.guard` itself (`DIRECT_ASKED`: the Tenant Relations
  management's actions, the committee's, the sharing of a case package). tests/test_stepup_no_mfa_warning_2750.py scans the package for
  those calls and fails on a permission that is missing here (or listed here and no longer asked).

Not counted: the physical actions (`step_up.guard_action`: opening a door, disarming, a bypass - an operator's actions), the service
identity (`identity.service_user_id`, the add-on's own account, as services/factor_policy exempts it) and an inactive or disabled account
(`factor_policy._people`, the compliance view's list of people). Reads only; names and ids never leave this module except to the caller,
which shows them to a system administrator only."""
from __future__ import annotations

import sqlite3
from typing import Any

from . import step_up

# the permissions a route passes to `step_up.guard` itself (beside the gate of require(), which covers GATED_PERMISSIONS)
DIRECT_ASKED = frozenset({
    "tenants.manage",            # routers/tenants_link.py, routers/tenants_privacy.py
    "tenants.structure",         # routers/tenants_structure.py
    "tenants.reveal",            # routers/tenants.py, routers/tenants_devices.py (the phone approval), routers/tenants_file.py
    "tenants.file.export",       # routers/tenants_file.py, routers/tenants_privacy.py
    "tenants.committee.manage",  # routers/tenants_committee.py (TENANTS-COMMITTEE-STEPUP-2740)
    "cases.share",               # routers/evidence_links.py (a case package to a device outside)
})
ASKED = step_up.GATED_PERMISSIONS | DIRECT_ASKED
NAMES_MAX = 10  # names written into the check's text for a system administrator; the rest are counted


def uncovered(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """The active people who hold a permission of ASKED somewhere and have no step-up method, sorted by name: `user_id`, `name`.
    Does not read the switch (`security.step_up`): the caller decides when the answer matters."""
    from ..rbac import permissions_anywhere
    from . import factor_policy

    out: list[dict[str, Any]] = []
    for person in factor_policy._people(conn):
        uid = person["user_id"]
        if factor_policy.is_service_identity(conn, uid):
            continue
        if not ASKED.intersection(permissions_anywhere(conn, factor_policy.internal(uid))):
            continue
        if step_up.methods_of(conn, uid):
            continue
        out.append({"user_id": uid, "name": person["name"] or uid})
    return sorted(out, key=lambda p: (str(p["name"]).casefold(), p["user_id"]))
