"""Provision-ISR events for the per-recorder event loop (CR-025 on CR-024).

`events_ingest.AlertStreamListener` is the per-recorder pipeline (reader thread -> bounded queue -> writer thread ->
`store_alert` with the recorder's camera lookup, dedup, rules, WebSocket publish, coverage gaps). For a Provision recorder
its reader is `run_loop` below instead of the ISAPI alert stream:

- `event_mode = poll` (default): GetAlarmStatus (+ channel status when the device does not report chlOfflineAlarm) every
  `poll_interval_s` (default 2 s, never below 1 s), edges by `AlarmTracker`; PROVISION-V2-2590: GetAlarmStatusInfo /
  GetChannelInfo on a device whose GetSupportedAPIs lists them, and GetAlarmStatusInfo as the fallback when GetAlarmStatus is
  refused (`ProvisionIsrAdapter.alarm_levels`). The API list is asked again after a lost connection;
- `event_mode = push`: the device posts to the add-on's `PushListener` (one per process, `push_port`, default 18091,
  answering only the configured recorders' addresses). While the push path is healthy no polling happens; when it is stale
  (no message for three heartbeat intervals) the loop polls, so a device that also answers an alarm-status read loses no
  events. Pointing the device at the listener is a device write (`configure_push`, behind the approval gate) and is NOT done
  here; `push_setup` gives the values the owner types into the device's alarm-server page by hand (PROVISION-V2-2590). A device
  whose own API list names no alarm-status read (the NMC units) is never asked for alarm levels: in poll mode (and in a stale
  push fallback) only the channel states are read, and its alarms arrive only by push.
- SEC-2590-FIXES (security review 2.59 finding 1): on such a push-only device the stale fallback can NOT replace push - its
  channel poll sees camera offline / back online, not motion, smart or disk alarms. When its push path stays silent past the
  start-up grace (`PushReceiver.silent`) the recorder is NOT reported connected: `last_error = "push_silent"`, the outage clock
  (`disconnected_since`) starts, and a coverage gap is recorded when push messages arrive again. The channel poll goes on, so
  an offline camera is still reported. Recorder health names it (services/recorder_health.py, the `events` section).

A disconnection longer than GAP_AFTER_S records a coverage gap exactly like the alert stream. Read-only against the device."""
from __future__ import annotations

import ipaddress
import logging
import socket
import threading
import time
from typing import TYPE_CHECKING, Any

from ...errors import ApiError
from .provision_isr import AlarmTracker, ProvisionIsrAdapter, error_summary
from .provision_push import PushListener, PushReceiver
from ...test_reset import register_reset

if TYPE_CHECKING:
    from ..events_ingest import AlertStreamListener

log = logging.getLogger("smplwise.provision_events")
DEFAULT_PUSH_PORT = 18091
# a lost connection (not a refused read): the device may come back with another firmware, so its API list is asked again
RECONNECT_CODES = frozenset({"source_unavailable", "source_timeout", "deadline_exceeded"})
# SEC-2590-FIXES finding 1: a push-only recorder whose push path is silent (no alarm can reach Arx; the channel poll still runs)
PUSH_SILENT = "push_silent"

_PUSH_LOCK = threading.Lock()
_PUSH: PushListener | None = None
_RECEIVERS: dict[str, PushReceiver] = {}  # recorder id -> receiver
_SINKS: dict[str, "AlertStreamListener"] = {}


def _extra(settings: Any) -> dict[str, Any]:
    return settings.nvr_extra if isinstance(settings.nvr_extra, dict) else {}


def _sink(recorder_id: str, alerts: list) -> None:
    listener = _SINKS.get(recorder_id)
    if listener is not None:
        for a in alerts:
            listener.submit(a)


AUTH_MODES = ("token", "address", "token_and_address")


def _poll_interval(value: Any) -> float:
    """Security review Low: a stored value that is not a number (saved before validation) falls back to 2 s with a warning
    instead of ending the event loop; bounded to 1..3600 s."""
    try:
        return min(3600.0, max(1.0, float(value or 2.0)))
    except (TypeError, ValueError):
        log.warning("provision: poll_interval_s is not a number; using 2 s")
        return 2.0


PUSH_KEY_NAME = "push.key"
PUSH_GENERATIONS_NAME = "push_generations.json"
_GEN_LOCK = threading.Lock()


def _push_key_dir(settings: Any):  # noqa: ANN202
    from ..connection_store import key_path

    return key_path(settings).parent


def push_generation(settings: Any, recorder_id: str) -> int:
    import json

    p = _push_key_dir(settings) / PUSH_GENERATIONS_NAME
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return int(data.get(recorder_id, 0)) if isinstance(data, dict) else 0
    except (OSError, ValueError, TypeError):
        return 0


def bump_push_generation(settings: Any, recorder_id: str) -> int:
    """A removed recorder's push token is retired for good: the next recorder with the same id gets a new token, so a device
    still configured with the old path (a replaced or stolen unit) is refused. Atomic write (temp file + replace)."""
    import json
    import os
    import secrets

    d = _push_key_dir(settings)
    p = d / PUSH_GENERATIONS_NAME
    with _GEN_LOCK:
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            data = data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            data = {}
        gen = int(data.get(recorder_id, 0) or 0) + 1
        data[recorder_id] = gen
        d.mkdir(parents=True, exist_ok=True)
        tmp = d / f".{PUSH_GENERATIONS_NAME}.{secrets.token_hex(4)}.tmp"
        tmp.write_text(json.dumps(data, sort_keys=True), encoding="utf-8")
        try:
            os.chmod(tmp, 0o600)
        except OSError:
            pass
        os.replace(tmp, p)
    return gen


def push_token(settings: Any, recorder_id: str) -> str | None:
    """The recorder's push path token: HMAC-SHA256(push secret, "provision-push|<recorder>|<generation>")[:32].
    Security review finding 5: the push secret is its own random per-installation key (keys/push.key, 0600), not the key that
    encrypts the stored passwords, and the recorder generation (bumped when the recorder is removed) retires the token of a
    removed recorder even when its id is reused. Never stored; None when the key cannot be created."""
    import hashlib
    import hmac

    from ..connection_store import _load_or_create_key

    key = _load_or_create_key(settings, create=True, path=_push_key_dir(settings) / PUSH_KEY_NAME)
    if not key:
        return None
    gen = push_generation(settings, recorder_id)
    return hmac.new(key, f"provision-push|{recorder_id}|{gen}".encode("utf-8"), hashlib.sha256).hexdigest()[:32]


def _local_address_towards(host: str) -> str | None:
    """The local address this machine uses to reach `host` (a UDP connect sends no packet)."""
    try:
        target = socket.gethostbyname(host)
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect((target, 9))
            return s.getsockname()[0]
    except OSError:
        return None


def push_target(settings: Any, recorder_id: str) -> dict[str, Any]:
    """What the device must be told (configure_push): the address and port the ADD-ON is reachable at from the recorder, the
    path carrying the token, and the auth mode. `push_advertise_host` / `push_advertise_port` (recorder extras) win: inside the
    add-on the container's own address is not the host's. NVR-PUSH-AUTOCONF-2620: without them the HA host's LAN address is read
    from the Supervisor (`/network/info`: the interface whose network holds the recorder's address, else the primary one;
    `advertise_source` = `supervisor`) and the port from the add-on's own 18091/tcp mapping (`/addons/self/info`); inside the
    add-on the container's own address is never offered (`unknown`). Outside a container the local address towards the recorder
    is offered (`detected`). Never logged; returned only to system administrators."""
    extra = _extra(settings)
    adv = advertise(settings)
    mode = str(extra.get("push_auth") or "token")
    mode = mode if mode in AUTH_MODES else "token"
    token = push_token(settings, recorder_id) if mode != "address" else None
    return {"host": adv["host"], "port": adv["port"], "path": f"/{token}/SendAlarmStatus" if token else "/SendAlarmStatus", "auth": mode,
            "advertise_source": adv["host_source"], "port_source": adv["port_source"], "listen_port": adv["listen_port"],
            "port_mapping": adv["port_mapping"], "mapped_port": adv["mapped_port"], "in_addon": adv["in_addon"]}


# PROVISION-V2-2590: the NVR's alarm-server form (GetAlarmServerConfig on the NMC units, 2026-12-08): serverAddr maxLen 15 (IPv4
# only), serverPort 10-65535, url maxLen 60, heartbeatInterval min 5
URL_MAX = 60
ADDR_MAX = 15
PORT_MIN = 10
HEARTBEAT_MIN = 5
DEFAULT_HEARTBEAT_S = 30
ADDON_PORT_KEY = f"{DEFAULT_PUSH_PORT}/tcp"


def _ipv4(value: str | None) -> ipaddress.IPv4Address | None:
    try:
        got = ipaddress.ip_address(str(value or "").strip())
    except ValueError:
        return None
    return got if isinstance(got, ipaddress.IPv4Address) else None


def addon_port_mapping(settings: Any) -> dict[str, Any]:
    """Whether the add-on's push port (18091/tcp, `null` = not published in config.yaml) is mapped to a host port, read from the
    Supervisor's `GET /addons/self/info` `network` (an allow-listed read). `state`: mapped | not_mapped | unknown (not in the
    add-on, no Supervisor, or an answer without the key)."""
    from .. import self_update

    if not getattr(settings, "in_addon", False) or not self_update.configured(settings):
        return {"state": "unknown", "host_port": None}
    reply = self_update.call(settings, "GET", self_update.P_INFO, timeout=5.0)
    data = reply.data if reply.kind == "ok" and isinstance(reply.data, dict) else None
    network = data.get("network") if data is not None else None
    if not isinstance(network, dict) or ADDON_PORT_KEY not in network:
        return {"state": "unknown", "host_port": None}
    value = network.get(ADDON_PORT_KEY)
    if isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= 65535:
        return {"state": "mapped", "host_port": value}
    return {"state": "not_mapped", "host_port": None}


def _in_addon(settings: Any) -> bool:
    return bool(getattr(settings, "in_addon", False))


def _supervisor_address(settings: Any) -> str | None:
    """NVR-PUSH-AUTOCONF-2620: the HA host's LAN IPv4 as the recorder sees it, from the Supervisor's `/network/info` (the
    allow-listed read of camera_discovery.ranges, cached there): the host interface whose network holds the recorder's address,
    else the primary interface (ranges lists it first). None without a Supervisor answer."""
    try:
        from ..camera_discovery import ranges

        ifaces = ranges.site_interfaces(settings)
    except Exception:  # noqa: BLE001 - optional: no Supervisor here
        ifaces = []
    nvr = _ipv4(settings.nvr_host)
    for iface in ifaces:
        if nvr is not None and nvr in iface.network:
            return str(iface.ip)
    return str(ifaces[0].ip) if ifaces else None


def advertise(settings: Any) -> dict[str, Any]:
    """Where the recorder must post (NVR-PUSH-AUTOCONF-2620), and where each value came from.
    host: `push_advertise_host` (configured) > the Supervisor's host interface (supervisor) > outside the add-on only, the local
    address towards the recorder (detected) > None (unknown). Inside the add-on the detected address is the container's, so it is
    never used there.
    port: `push_advertise_port` (configured) > the add-on's host port mapped to 18091/tcp (mapping) > the listener's own port
    (default: right outside a container; inside the add-on it is only a guess and `port_mapping` says why)."""
    extra = _extra(settings)
    listen = int(extra.get("push_port") or DEFAULT_PUSH_PORT)
    host = str(extra.get("push_advertise_host") or "").strip() or None
    host_source = "configured" if host else "unknown"
    if host is None:
        host = _supervisor_address(settings)
        host_source = "supervisor" if host else "unknown"
    if host is None and not _in_addon(settings):
        host = _local_address_towards(settings.nvr_host or "")
        host_source = "detected" if host else "unknown"
    mapping = addon_port_mapping(settings)
    port = extra.get("push_advertise_port")
    port_source = "configured" if port else ("mapping" if mapping["host_port"] else "default")
    return {"host": host, "host_source": host_source, "port": int(port or mapping["host_port"] or listen), "port_source": port_source,
            "listen_port": listen, "port_mapping": mapping["state"], "mapped_port": mapping["host_port"], "in_addon": _in_addon(settings)}


def host_fits(host: str | None) -> bool:
    """The NVR's serverAddr: an IPv4 address of at most ADDR_MAX characters (GetAlarmServerConfig of the NMC units)."""
    return _ipv4(host) is not None and len(host or "") <= ADDR_MAX


# NVR-PUSH-AUTOCONF-2620: why "configure the recorder automatically" cannot run now (checked before anything is sent), worst first
APPLY_REASONS = ("writes_off", "host_unknown", "host_unfit", "port_not_mapped", "port_unknown", "path_too_long")


def apply_blockers(target: dict[str, Any], *, writes_enabled: bool) -> list[str]:
    """Every APPLY_REASONS entry that stops the automatic configuration now, worst first (empty: it may run). `target` = push_target.
    Inside the add-on a port that is neither configured nor read from the add-on's mapping is refused (the listener's own port is the
    container's)."""
    out: list[str] = []
    if not writes_enabled:
        out.append("writes_off")
    if not target.get("host"):
        out.append("host_unknown")
    elif not host_fits(target["host"]):
        out.append("host_unfit")
    if target.get("in_addon") and target.get("port_source") == "default":
        out.append("port_not_mapped" if target.get("port_mapping") == "not_mapped" else "port_unknown")
    if len(str(target.get("path") or "")) > URL_MAX:
        out.append("path_too_long")
    return out


def apply_blocker(target: dict[str, Any], *, writes_enabled: bool) -> str | None:
    """The first of apply_blockers, or None."""
    found = apply_blockers(target, writes_enabled=writes_enabled)
    return found[0] if found else None


def push_setup(settings: Any, recorder_id: str, *, push_only: bool | None = None, writes_enabled: bool = False) -> dict[str, Any]:
    """PROVISION-V2-2590: what the owner types into the NVR's alarm-server page by hand (host, port, the url path with the token,
    heartbeat) and whether it fits that form (serverAddr: IPv4, at most 15 characters; url at most 60). The token is a secret:
    returned only to system administrators, never logged. Read-only: nothing is written to the device.
    NVR-PUSH-AUTOCONF-2620: the same values `apply` would send (push_target / advertise), whether the recorder's writes switch is
    on, and whether "configure the recorder automatically" can run now (`auto_configure`: ready, or the first blocking reason)."""
    extra = _extra(settings)
    target = push_target(settings, recorder_id)
    host = target["host"]
    port = int(target["port"])
    heartbeat = max(HEARTBEAT_MIN, int(extra.get("push_heartbeat_s") or DEFAULT_HEARTBEAT_S))
    path = target["path"]
    receiver = _RECEIVERS.get(recorder_id)
    blockers = apply_blockers(target, writes_enabled=writes_enabled)
    return {
        "recorder_id": recorder_id,
        "event_mode": "push" if extra.get("event_mode") == "push" else "poll",
        "push_only": push_only,
        "host": host, "host_source": target["advertise_source"], "host_fits": host_fits(host), "host_max": ADDR_MAX,
        "port": port, "port_source": target["port_source"], "port_fits": PORT_MIN <= port <= 65535,
        "path": path, "path_length": len(path), "path_fits": len(path) <= URL_MAX, "path_max": URL_MAX,
        "auth": target["auth"], "heartbeat_s": heartbeat,
        "listen_port": target["listen_port"], "port_mapping": target["port_mapping"], "mapped_port": target["mapped_port"],
        "listening": receiver is not None,
        "received": receiver.state() if receiver is not None else None,
        "writes_enabled": writes_enabled,
        "auto_configure": {"ready": not blockers, "reason": blockers[0] if blockers else None, "reasons": blockers},
    }


def receiver_state(recorder_id: str) -> tuple[bool, dict[str, Any] | None]:
    """(listening, the receiver's counters) of this recorder in this process - counts only, never an address or the token."""
    receiver = _RECEIVERS.get(recorder_id)
    return receiver is not None, (receiver.state() if receiver is not None else None)


def _register_push(listener: "AlertStreamListener", adapter: ProvisionIsrAdapter) -> PushReceiver | None:
    """Attach this recorder to the process-wide push listener (started on first use, on the container port `push_port`,
    default 18091 = the port config.yaml maps). Per recorder: its own receiver, its token and / or its source address.
    None when it cannot listen (then the loop keeps sampling)."""
    global _PUSH
    s = listener.settings
    mode = str(_extra(s).get("push_auth") or "token")
    mode = mode if mode in AUTH_MODES else "token"
    address: str | None = None
    try:
        address = socket.gethostbyname(s.nvr_host or "")
    except OSError:
        if mode != "token":
            return None  # the address is the credential here
        address = None  # token mode: the address only keeps this recorder's listener slots (SEC-2590-FIXES finding 2)
    token = push_token(s, listener.recorder_id) if mode != "address" else None
    if mode != "address" and not token:
        return None
    port = int(_extra(s).get("push_port") or DEFAULT_PUSH_PORT)
    receiver = PushReceiver(listener.recorder_id, ipc=False, heartbeat_s=int(_extra(s).get("push_heartbeat_s") or 30))
    with _PUSH_LOCK:
        _RECEIVERS[listener.recorder_id] = receiver
        _SINKS[listener.recorder_id] = listener
        if _PUSH is None:
            try:
                _PUSH = PushListener({}, _sink, host="0.0.0.0", port=port)
                _PUSH.start()
            except OSError as exc:
                log.warning("provision push listener could not start on port %s: %s", port, type(exc).__name__)
                _PUSH = None
                return None
        if mode == "address" and address:
            holder = _PUSH.sources.get(address)
            if holder is not None and holder.recorder_id != listener.recorder_id:
                # security review M2: two recorders behind one address (NAT, different ports) cannot share address
                # authentication - events would land on the wrong recorder's cameras. Refused; this recorder keeps sampling.
                log.warning("provision push: recorder %s shares its source address with %s; address mode refused (use token mode)",
                            listener.recorder_id, holder.recorder_id)
                _RECEIVERS.pop(listener.recorder_id, None)
                _SINKS.pop(listener.recorder_id, None)
                return None
            _PUSH.sources[address] = receiver
        if token:
            _PUSH.tokens[token] = (receiver, address if mode == "token_and_address" else None)
        if address:
            _PUSH.recorder_addresses[address] = receiver  # SEC-2590-FIXES finding 2: its slots are kept (not authentication)
    return receiver


def push_health(recorder_id: str) -> dict[str, Any] | None:
    """SEC-2590-FIXES finding 1: the push receiver of this recorder for its health card (None when it takes no push in this process):
    whether it is silent and the age of its last message. Counts only - never an address or the token."""
    with _PUSH_LOCK:
        receiver = _RECEIVERS.get(recorder_id)
        listener = _PUSH
    if receiver is None:
        return None
    # SEC-2590-FIXES finding 2: the listener's load refusals (shared by every recorder: counts, never who)
    return {"silent": receiver.silent(), "last_message_age_s": receiver.state()["last_message_age_s"],
            "limited": listener.limited if listener is not None else 0,
            "limited_recently": listener.limited_recently() if listener is not None else False}


def unregister_push(recorder_id: str) -> None:
    """Security review L4: a stopped or removed recorder's token / address no longer routes pushes."""
    with _PUSH_LOCK:
        receiver = _RECEIVERS.pop(recorder_id, None)
        _SINKS.pop(recorder_id, None)
        if receiver is not None and _PUSH is not None:
            _PUSH.unregister(receiver)


# test-only: no product caller; used by tests/test_provision_push_addon.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def stop_push() -> None:
    global _PUSH
    with _PUSH_LOCK:
        if _PUSH is not None:
            _PUSH.stop()
        _PUSH = None
        _RECEIVERS.clear()
        _SINKS.clear()


def _push_only(ad: ProvisionIsrAdapter) -> bool:
    """The device lists no alarm-status read (from the API list the poll round just read; a failed read counts as not push-only)."""
    try:
        return bool(ad.push_only())
    except Exception:  # noqa: BLE001 - never ends the loop
        return False


def run_loop(listener: "AlertStreamListener", *, adapter: ProvisionIsrAdapter | None = None, sleep=None) -> None:
    """The reader of a Provision recorder's AlertStreamListener (see module doc). Never raises."""
    from ..events_ingest import close_gap, outage_of
    from ...db import now_iso

    s = listener.settings
    st = listener.state
    ad = adapter or ProvisionIsrAdapter(listener.recorder_id, s)
    interval = _poll_interval(_extra(s).get("poll_interval_s"))
    tracker = AlarmTracker()
    receiver = _register_push(listener, ad) if ad.event_mode() == "push" else None
    wait = sleep or listener.stop.wait
    backoff = 5.0
    zone_at = 0.0
    while not listener.stop.is_set():
        if receiver is not None and not receiver.stale():
            if st.disconnected_since is not None:
                # SEC-2590-FIXES finding 1: push is back - the silent (or unreachable) stretch is a coverage gap; a failed gap write
                # is retried on the next round (BACKEND-SAFETY-2435)
                if close_gap(listener.db, st.disconnected_since, st.last_error or "disconnected", listener.recorder_id, "provision events gap",
                             outage_s=outage_of(st)):
                    st.disconnected_since = None
            if st.last_error == PUSH_SILENT:
                log.info("provision events (%s): push messages arrive again", listener.recorder_id)
            st.connected = True
            st.last_error = None
            st.last_heartbeat_at = now_iso()
            wait(1.0)
            continue
        try:
            alerts = ad.poll_events(tracker)
        except ApiError as exc:
            st.last_error = exc.code
            if st.connected:
                st.reconnects += 1
            st.connected = False
            if st.disconnected_since is None:
                st.disconnected_since = time.time()
            if exc.code in RECONNECT_CODES and hasattr(ad, "invalidate_support"):
                ad.invalidate_support()
            # PROVISION-V2-2590: the command, HTTP status and device errorCode with its name (never errorDesc, an address or a secret)
            log.warning("provision events (%s): %s (retry in %.0fs)", listener.recorder_id, error_summary(exc), backoff)
            wait(backoff)
            backoff = min(60.0, backoff * 2)
            continue
        except Exception:  # noqa: BLE001 - never die
            log.exception("provision events (%s) crashed; retrying", listener.recorder_id)
            wait(backoff)
            backoff = min(60.0, backoff * 2)
            continue
        if receiver is not None and receiver.silent() and _push_only(ad):
            # SEC-2590-FIXES finding 1: the channel poll answered, but this device has no alarm read - nothing replaces its silent push.
            # Not connected, an error the health card names, and the outage clock runs until push messages arrive again.
            if st.last_error != PUSH_SILENT:
                log.warning("provision events (%s): no push message from a push-only recorder for %ss; its alarms cannot arrive",
                            listener.recorder_id, 3 * receiver.heartbeat_s)
            if st.connected:
                st.reconnects += 1
            st.connected = False
            st.last_error = PUSH_SILENT
            if st.disconnected_since is None:
                st.disconnected_since = time.time()
            backoff = 5.0
            for a in alerts:  # camera offline / back online still count
                listener.submit(a)
            wait(interval)
            continue
        if st.disconnected_since is not None:
            # BACKEND-SAFETY-2435: a failed gap write is logged and retried on the next round; it never ends this thread
            if close_gap(listener.db, st.disconnected_since, st.last_error or "disconnected", listener.recorder_id, "provision events gap",
                         outage_s=outage_of(st)):
                st.disconnected_since = None
        st.connected = True
        st.last_error = None
        st.last_heartbeat_at = now_iso()
        backoff = 5.0
        for a in alerts:
            listener.submit(a)
        if time.monotonic() - zone_at > 600 and adapter is None:  # the device clock rule for the health note (1 read / 10 min)
            zone_at = time.monotonic()
            try:
                from .provision_playback import ProvisionPlayback

                ProvisionPlayback(ad, listener.tz_getter()).zone()
            except Exception:  # noqa: BLE001 - optional
                pass
        wait(interval)
    st.connected = False
    if receiver is not None:
        unregister_push(listener.recorder_id)  # L4: the loop ended (recorder stopped, disabled or removed)


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it).
    REPORT-MORE-2670: and the push listener - a test whose recorder is a Provision-ISR one starts it (`_register_push`), and it stayed
    listening into the next tests (test_singletons_registered.py then found a live `_PUSH`)."""
    global _PUSH
    with _PUSH_LOCK:
        if _PUSH is not None:
            _PUSH.stop()
        _PUSH = None
        _RECEIVERS.clear()
        _SINKS.clear()


register_reset(__name__, ("_RECEIVERS", "_SINKS", "_PUSH"), _reset_for_tests)  # CR-SINGLETON-RESETS-2460: module-level tables (tests/test_singletons_registered.py)
