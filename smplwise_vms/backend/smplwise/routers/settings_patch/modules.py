"""`PATCH /settings`: the switches that get their own audit row when they actually change - self-update, and the tickets,
emergency readiness, maintenance and document-reading modules. The check only notes the change; the row is written after the
values are stored, in the order of `AFTER` (settings_patch/__init__.py)."""
from __future__ import annotations

from ...audit import audit
from ...db import get_setting
from ...services.settings_store import DEFAULTS
from .._common import rid as _rid
from . import Patch


def update_switch(patch: Patch) -> None:
    """2.4.4: the CR-021 self-update switch gets its own audit row when it actually changes."""
    changes, conn = patch.changes, patch.conn
    if "update.apply_enabled" in changes:
        current_switch = get_setting(conn, "update.apply_enabled", DEFAULTS["update.apply_enabled"]) or DEFAULTS["update.apply_enabled"]
        if changes["update.apply_enabled"] != ("false" if current_switch == "false" else "true"):
            patch.update_switch = changes["update.apply_enabled"]


def tickets_switch(patch: Patch) -> None:
    """CR-038: the module switch gets its own audit row when it actually changes."""
    changes, conn = patch.changes, patch.conn
    if "tickets.enabled" in changes:
        current_tickets = get_setting(conn, "tickets.enabled", DEFAULTS["tickets.enabled"]) or DEFAULTS["tickets.enabled"]
        if changes["tickets.enabled"] != ("true" if current_tickets == "true" else "false"):
            patch.tickets_switch = changes["tickets.enabled"]


def maintenance_switch(patch: Patch) -> None:
    """CR-MAINT215: the module switch gets its own audit row when it actually changes."""
    changes, conn = patch.changes, patch.conn
    if "maintenance.enabled" in changes:
        current_maint = get_setting(conn, "maintenance.enabled", DEFAULTS["maintenance.enabled"]) or DEFAULTS["maintenance.enabled"]
        if changes["maintenance.enabled"] != ("true" if current_maint == "true" else "false"):
            patch.maintenance_switch = changes["maintenance.enabled"]


def docread_switch(patch: Patch) -> None:
    """SUPPLIERDOCS-297: the document-reading switch gets its own audit row when it actually changes."""
    changes, conn = patch.changes, patch.conn
    if "docread.enabled" in changes:
        current_dr = get_setting(conn, "docread.enabled", DEFAULTS["docread.enabled"]) or DEFAULTS["docread.enabled"]
        if changes["docread.enabled"] != ("true" if current_dr == "true" else "false"):
            patch.docread_switch = changes["docread.enabled"]


def emergency_switch(patch: Patch) -> None:
    """CR-EMERG104: the module switch gets its own audit row when it actually changes."""
    changes, conn = patch.changes, patch.conn
    if "emergency_readiness.enabled" in changes:
        current_em = get_setting(conn, "emergency_readiness.enabled", DEFAULTS["emergency_readiness.enabled"]) or DEFAULTS["emergency_readiness.enabled"]
        if changes["emergency_readiness.enabled"] != ("true" if current_em == "true" else "false"):
            patch.emergency_switch = changes["emergency_readiness.enabled"]


# ---------------------------------------------------------------- after the values are stored

def update_changed(patch: Patch) -> None:
    if patch.update_switch is not None:
        audit(patch.conn, actor=patch.principal, action="system.update.apply_enabled", decision="allowed", resource_type="installation", resource_id="update",
              request_id=_rid(patch.request), details={"to": patch.update_switch == "true"})


def tickets_changed(patch: Patch) -> None:
    tickets_switch = patch.tickets_switch
    if tickets_switch is not None:
        audit(patch.conn, actor=patch.principal, action="tickets.module.enable" if tickets_switch == "true" else "tickets.module.disable", decision="allowed",
              resource_type="installation", resource_id="tickets", request_id=_rid(patch.request))
        from ...services.tickets.public_runtime import RUNTIME as tickets_public  # CR-038 S4: the handler page follows at once (W3, W12)

        tickets_public.module_switched(tickets_switch == "true")


def emergency_changed(patch: Patch) -> None:
    emergency_switch = patch.emergency_switch
    if emergency_switch is not None:
        audit(patch.conn, actor=patch.principal, action="emergency_readiness.module.enable" if emergency_switch == "true" else "emergency_readiness.module.disable", decision="allowed",
              resource_type="installation", resource_id="emergency_readiness", request_id=_rid(patch.request))


def maintenance_changed(patch: Patch) -> None:
    maintenance_switch = patch.maintenance_switch
    if maintenance_switch is not None:
        audit(patch.conn, actor=patch.principal, action="maintenance.module.enable" if maintenance_switch == "true" else "maintenance.module.disable", decision="allowed",
              resource_type="installation", resource_id="maintenance", request_id=_rid(patch.request))


def docread_changed(patch: Patch) -> None:
    docread_switch = patch.docread_switch
    if docread_switch is not None:
        audit(patch.conn, actor=patch.principal, action="docread.enable" if docread_switch == "true" else "docread.disable", decision="allowed",
              resource_type="installation", resource_id="docread", request_id=_rid(patch.request))


def station_media_direct_v2(patch: Patch) -> None:
    """WISKEY-MEDIA-V2-2530 (owner 25.11): `access.station_media_direct_v2` - station media over WisKey's signed direct transport v2 when
    the bridge key set is rotated (services/wiskey_media_v2.py). It changes which signed protocol carries video, talk and listening, so only
    a system administrator changes it; turning it on needs the bridge that serves v2 for WisKey (0.10.9+, as Arx last saw it). A repeated
    value is dropped from the change; every attempt that changes it is audited (allowed or denied); a refusal fails the whole request."""
    from ...error_text import tpl
    from ...errors import field_error
    from ...services import wiskey_media_v2 as media_v2

    changes, conn, request, principal = patch.changes, patch.conn, patch.request, patch.principal
    key = media_v2.SETTING_KEY
    if key not in changes:
        return
    current = media_v2.setting(conn)
    if changes[key] == current:
        changes.pop(key)
        return
    from ...rbac import is_system_admin

    details = {"from": current, "to": changes[key], "bridge_version": media_v2.bridge_version(conn), "bridge_required": media_v2.BRIDGE_REQUIRED}
    if not is_system_admin(conn, principal.user_id):
        audit(conn, actor=principal, action=key, decision="denied", resource_type="installation", resource_id="*", reason="not_system_admin",
              request_id=_rid(request), details=details)
        raise field_error("רק מנהל מערכת משנה את ערוץ המדיה החתום של עמדות WisKey.", [key], code="forbidden", status=403,
                          legacy={"field": key},
                          extra={"message_en": "Only a system administrator changes the signed media channel of the WisKey stations."})
    if changes[key] == "on" and not media_v2.bridge_ok(conn):
        audit(conn, actor=principal, action=key, decision="denied", resource_type="installation", resource_id="*", reason="bridge_outdated",
              request_id=_rid(request), details=details)
        raise field_error(tpl("מדיה בחיבור החתום החדש דורשת רכיב חיבור {required} ומעלה (כעת {version}).",
                              required=media_v2.BRIDGE_REQUIRED, version=details["bridge_version"] or "?"),
                          [key], code="bridge_outdated", status=409, legacy={"field": key},
                          extra={"required": media_v2.BRIDGE_REQUIRED, "version": details["bridge_version"],
                                 "message_en": f"Media over the new signed connection needs the bridge {media_v2.BRIDGE_REQUIRED} or newer "
                                               f"(now {details['bridge_version'] or '?'})."})
    audit(conn, actor=principal, action=key, decision="allowed", resource_type="installation", resource_id="*", request_id=_rid(request),
          details=details)


def station_caps_only_when_read(patch: Patch) -> None:
    """STATION-CAPS-2600 review fixes (Fable 09.12, finding 2): `access.station_caps_only_when_read` - whether the door / intercom screens
    enforce WisKey's per-station capabilities only once they were read successfully (on, the default) or also hide every
    capability-bound action while they could not be read (off). It decides whether a door button can disappear, so only a system
    administrator changes it. A repeated value is dropped from the change; every attempt that changes it is audited (allowed or denied)."""
    from ...errors import field_error
    from ...rbac import is_system_admin
    from ...services import wiskey_station_caps as station_caps

    changes, conn, request, principal = patch.changes, patch.conn, patch.request, patch.principal
    key = station_caps.ONLY_WHEN_READ_KEY
    if key not in changes:
        return
    current = "on" if station_caps.only_when_read(conn) else "off"
    if changes[key] == current:
        changes.pop(key)
        return
    details = {"from": current, "to": changes[key]}
    if not is_system_admin(conn, principal.user_id):
        audit(conn, actor=principal, action=key, decision="denied", resource_type="installation", resource_id="*", reason="not_system_admin",
              request_id=_rid(request), details=details)
        raise field_error("רק מנהל מערכת משנה את אכיפת היכולות של עמדות הכניסה.", [key], code="forbidden", status=403, legacy={"field": key},
                          extra={"message_en": "Only a system administrator changes how the entry stations' capabilities are enforced."})
    audit(conn, actor=principal, action=key, decision="allowed", resource_type="installation", resource_id="*", request_id=_rid(request),
          details=details)


def akuvox_writes_allowed(patch: Patch) -> None:
    """AKUVOX-READONLY-2610 (owner 09.12): `access.akuvox_writes_allowed` - off (the default: Akuvox stations are read only, enforced at
    every chokepoint; removals that only reduce access are allowed) | on (for the owner's own tests: an Akuvox station behaves exactly like
    a Hikvision station - door, PIN, grants, people). It decides whether Arx writes to a door station at all, so only a system administrator
    changes it; like every settings change it needs the step-up proof when `security.step_up` is on (services/step_up.py, the settings
    gate). A repeated value is dropped from the change; every attempt that changes it is audited (allowed or denied)."""
    from ...errors import field_error
    from ...rbac import is_system_admin
    from ...services import akuvox_readonly

    changes, conn, request, principal = patch.changes, patch.conn, patch.request, patch.principal
    key = akuvox_readonly.AKUVOX_WRITES_KEY
    if key not in changes:
        return
    current = "on" if akuvox_readonly.writes_allowed_conn(conn) else "off"
    if changes[key] == current:
        changes.pop(key)
        return
    details = {"from": current, "to": changes[key]}
    if not is_system_admin(conn, principal.user_id):
        audit(conn, actor=principal, action=key, decision="denied", resource_type="installation", resource_id="*", reason="not_system_admin",
              request_id=_rid(request), details=details)
        raise field_error("רק מנהל מערכת מאפשר פקודות כתיבה לעמדות Akuvox.", [key], code="forbidden", status=403, legacy={"field": key},
                          extra={"message_en": "Only a system administrator allows write commands to Akuvox stations."})
    audit(conn, actor=principal, action=key, decision="allowed", resource_type="installation", resource_id="*", request_id=_rid(request),
          details=details)
    # review round 2 (M2): no reader caches the value being replaced; `off` is enforced at once, and once this request's transaction ends
    # the stored value is read afresh (never a stale `on` in the processes' paths that hold no settings)
    akuvox_readonly.switch_changing(conn, str(changes[key]))
