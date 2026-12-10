"""NVR-PUSH-AUTOCONF-2620 (owner request 10.12): Arx points a Provision-ISR recorder's alarm push (its alarm-server page) at the
add-on itself, instead of the installer typing the values on the recorder's web page.

The route (POST /recorders/{id}/push-setup/apply, routers/recorders.py) checks who may do it (a system administrator, `confirm: true`)
and that the recorder is a Provision-ISR one; this module does the rest, in this order, and sends nothing before the last step:

1. the recorder's writes switch ("אפשר שינויי הגדרות ב־NVR", services/nvr_write_switch.py) must be on - 409 `nvr_writes_off`;
2. the target (provision_events.push_target): the address must be known (configured by hand, or the HA host's LAN address read from
   the Supervisor) and fit the recorder's form (IPv4, at most 15 characters), the port must be known (configured, or the host port
   the add-on's 18091/tcp is mapped to; inside the add-on the listener's own port is the container's, never sent), and the url path
   with the token at most 60 characters - each a 409 with its own code and the reason in `details.reason`;
3. one request at a time per recorder (409 `push_apply_busy`);
4. `ProvisionIsrAdapter.configure_push`: GetAlarmServerConfig, a v1 firmware that cannot take the Set is refused (409
   `nvr_not_supported`, nothing sent), SetAlarmServerConfig once (never retried), GetAlarmServerConfig again to verify the address,
   port, heartbeat, enabled flag and (where the form has it) the url. A read-back that differs answers `applied: false`; a read-back
   that fails after the Set is an unknown outcome (503).

The events mode ("אירועים": poll / push) is NOT changed here (the safer choice, docs/changes/NVR-PUSH-AUTOCONF-2620.md): it is part of the
recorder's stored connection, whose changes go through the connection editor (test, revision, restart). The answer says whether it
still has to be set (`event_mode_action: "set_push"`).

Never logged, never answered, never audited: the address, the port and the path with the token. The answer carries the read-back as
booleans and numbers only."""
from __future__ import annotations

import logging
import threading
from typing import Any

from ...errors import ApiError
from ...test_reset import register_reset
from . import provision_events as pe

log = logging.getLogger("smplwise.provision_push_apply")

HEARTBEAT_S = pe.DEFAULT_HEARTBEAT_S  # the owner's 30 s (RECORDER-PUSH-HELP-2600 step 3)

WRITES_OFF = ("nvr_writes_off", "שינויי הגדרות ב־NVR כבויים עבור המקליט הזה. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.")
# reason -> (code, Hebrew text): what the administrator does instead (provision_events.APPLY_REASONS without writes_off)
BLOCKED: dict[str, tuple[str, str]] = {
    "host_unknown": ("push_address_unknown", "כתובת השרת כפי שהמקליט רואה אותה לא זוהתה. הזינו אותה ידנית בהגדרות המתקדמות של החיבור."),
    "host_unfit": ("push_address_unfit", "המקליט מקבל רק כתובת IPv4 של עד 15 תווים. הזינו את כתובת ה־IPv4 של השרת בהגדרות המתקדמות של החיבור."),
    "port_not_mapped": ("push_port_not_mapped", "פורט הדחיפה של Arx עדיין לא פתוח במערכת הבית. פתחו אותו בהגדרות הרשת של התוסף ונסו שוב."),
    "port_unknown": ("push_port_unknown", "לא ידוע איזה פורט פתוח במערכת הבית לדחיפות. הזינו אותו ידנית בהגדרות המתקדמות של החיבור."),
    "path_too_long": ("push_path_too_long", "הנתיב ארוך מדי לשדה של המקליט."),
}
BUSY = ("push_apply_busy", "הגדרת המקליט כבר מתבצעת. נסו שוב בעוד רגע.")

_LOCK = threading.Lock()
_RUNNING: set[str] = set()


def _reset_for_tests() -> None:
    _RUNNING.clear()


register_reset(__name__, ("_RUNNING",), _reset_for_tests)


def blocker(settings: Any, recorder_id: str, adapter: Any) -> tuple[str | None, dict[str, Any]]:
    """(the first reason that stops the configuration or None, the target). Nothing is sent."""
    target = pe.push_target(settings, recorder_id)
    return pe.apply_blocker(target, writes_enabled=bool(adapter.writes_enabled)), target


def refusal(reason: str) -> ApiError:
    """The 409 of a blocking reason (`details.reason` = the reason)."""
    code, text = WRITES_OFF if reason == "writes_off" else BLOCKED[reason]
    return ApiError(409, code, text, details={"reason": reason})


def apply(settings: Any, recorder_id: str, adapter: Any, target: dict[str, Any]) -> dict[str, Any]:
    """Send the configuration (the caller checked `blocker` first and wrote the attempt's audit row). Raises the adapter's
    ApiError unchanged (v1 firmware, device refusal, unknown outcome)."""
    with _LOCK:
        if recorder_id in _RUNNING:
            code, text = BUSY
            raise ApiError(409, code, text, details={"reason": "busy"})
        _RUNNING.add(recorder_id)
    try:
        out = adapter.configure_push(str(target["host"]), int(target["port"]), heartbeat_s=HEARTBEAT_S, path=target["path"])
    finally:
        with _LOCK:
            _RUNNING.discard(recorder_id)
    readback = dict(out.get("readback") or {})
    listening, received = pe.receiver_state(recorder_id)
    mode = adapter.event_mode()
    applied = out.get("applied") is True
    log.info("provision push setup (%s): applied=%s", recorder_id, applied)  # never the address, the port or the path
    return {
        "recorder_id": recorder_id,
        "applied": applied,
        "reason": None if applied else "readback_mismatch",
        "readback": {
            "address_configured": bool(readback.get("address_configured")),
            "address_matches": bool(readback.get("address_matches")),
            "port": readback.get("port"),
            "port_matches": bool(readback.get("port_matches")),
            "heartbeat_enabled": readback.get("heartbeat_enabled"),
            "heartbeat_s": readback.get("heartbeat_s"),
            "enabled": readback.get("enabled"),
            "path_supported": bool(readback.get("path_supported")),
            "path_matches": readback.get("path_matches"),
        },
        "previous": {"configured": bool((out.get("previous") or {}).get("configured")), "port": (out.get("previous") or {}).get("port")},
        "heartbeat_s": HEARTBEAT_S,
        "auth": target["auth"],
        "advertise_source": target["advertise_source"],
        "port_source": target["port_source"],
        "event_mode": mode,
        "event_mode_action": "none" if mode == "push" else "set_push",
        "listening": listening,
        "received": received,
    }
