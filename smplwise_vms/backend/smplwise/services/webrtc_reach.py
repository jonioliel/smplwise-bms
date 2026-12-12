"""WEBRTC-REACH-2590: can a viewer OUTSIDE the site network reach go2rtc over WebRTC? (Settings › Video & media › Video service.)

Field case (a site reached through a Cloudflare tunnel, 08.12): the signalling travels through Arx's relay (routers/media.py), but
the media of a WebRTC session flows directly between the browser and go2rtc. go2rtc offered only host candidates on its WebRTC port
(the site LAN, a VPN address in 100.64/10, IPv6 ULAs) and one server-reflexive candidate on a port the router chose at random - none
of them reachable from outside - so ICE stayed "checking" and the picture never came. MSE (fragments through the relay's socket)
works everywhere the page works.

What this module knows, from two read-only sources (it never writes to go2rtc, never creates or touches a stream):
- go2rtc's own configuration, `GET /api/config` through the adapter (services/go2rtc.py) - ONLY its `webrtc:` section is parsed
  (`listen`, `candidates`, `ice_servers`); the rest of the text (stream sources with credentials) is dropped unread, never stored,
  never logged. A go2rtc without a configuration file (404) or older than the config API is "unknown", not an error;
- what go2rtc actually advertised in recent live sessions: the relay's diagnostics (services/live_diag.py) hand every `webrtc/answer`
  SDP and `webrtc/candidate` frame go2rtc sends to `observe_frame`, which keeps the candidate CLASSES only (no address, no port other
  than "is it the WebRTC listen port"), for the last OBSERVED_SESSIONS sessions; and the players' own report of WebRTC attempts whose
  ICE never connected (the MSE socket that replaces one says so: `transport_fallback=ice_timeout`, routers/media.py), per channel.

Candidate classes (`classify`): `private` (RFC 1918, link-local, loopback, IPv6 ULA / link-local), `cgnat_vpn` (100.64.0.0/10 - a
carrier NAT or a VPN such as Tailscale: reachable only to members of that network), `mdns` (a `.local` name), `relay` (a TURN relay
candidate), `public_fixed` (a public address on the WebRTC listen port - reachable from outside when that port is forwarded to the HA
host) and `public_random` (a public address on another port: a NAT mapping a router chose at random, generally not reachable from
outside). The address ranges are explicit (not Python's `is_private`, which also hides the documentation ranges of RFC 5737 / 3849
the tests use as stand-ins for public addresses).

The verdict (`verdict`): `outside_relay` (a TURN relay is configured or was offered), `outside_ok` (a public candidate on the listen
port - provided the port is forwarded), `outside_failing` (that, but players of at least two different viewers recently fell back
to MSE because ICE never connected - on either channel: a viewer outside may use the ordinary interface over a tunnel too - so the
forward is likely missing; the misses of one viewer alone keep `outside_ok` with the note `single_viewer_ice_timeout`, REVIEW-2600B
finding 4), `inside_only` (no candidate a viewer outside can reach), `unknown` (no configuration and no session seen yet). The steps are codes the screen words in Hebrew:
`forward_port`, `add_candidate`, `turn_relay`, `open_live_once`, `check_forward`; the notes too (`single_viewer_ice_timeout`).

Privacy: the answer carries classes, counts and port numbers only - never an address (also not to administrators). Nothing here logs.
"""
from __future__ import annotations

import datetime as dt
import ipaddress
import re
import threading
import time
from collections import deque
from typing import Any, Iterable

from ..test_reset import register_reset
from .timeutil import iso_utc

DEFAULT_LISTEN_PORT = 8555  # go2rtc's default `webrtc.listen` (":8555", TCP and UDP)
OBSERVED_SESSIONS = 20  # the class sets of this many recent WebRTC sessions are kept
CONFIG_CAP = 256 * 1024  # bytes of go2rtc's configuration read at most
CONFIG_TIMEOUT_S = 4.0
CONFIG_CACHE_S = 30.0
TIMEOUT_WINDOW_S = 24 * 3600.0  # ICE timeouts reported by players count this long
# SEC-2600-LOW finding 9: one viewer's ICE misses count at most once per this many seconds (any player can name `ice_timeout`, so one
# viewer opening many sockets must not tilt the administrator's verdict on their own)
VIEWER_MISS_INTERVAL_S = 600.0
# REVIEW-2600B finding 4: the verdict turns to `outside_failing` only when this many DIFFERENT viewers reported a miss in the window (one
# viewer's single report - any user with `video.live` can send it - must not hold the administrator's verdict for 24 hours)
FAILING_MIN_VIEWERS = 2
NOTES = ("single_viewer_ice_timeout",)
CHANNELS = ("local", "remote")
FALLBACK_REASONS = ("ice_timeout", "ice_remembered", "answer_timeout")  # NMC-VIDEO-2632: answer_timeout is never an ICE miss

CLASSES = ("private", "cgnat_vpn", "mdns", "relay", "public_fixed", "public_random")
VERDICTS = ("outside_relay", "outside_ok", "outside_failing", "inside_only", "unknown")

_PRIVATE_NETS = tuple(ipaddress.ip_network(n) for n in (
    "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "169.254.0.0/16", "127.0.0.0/8", "0.0.0.0/8",
    "fc00::/7", "fe80::/10", "::1/128", "::/128",
))
_CGNAT = ipaddress.ip_network("100.64.0.0/10")

_CAND_RE = re.compile(r"(?:a=)?candidate:\S+\s+\d+\s+(\S+)\s+\d+\s+(\S+)\s+(\d+)\s+typ\s+(\S+)", re.IGNORECASE)


# ---------------------------------------------------------------- classification (pure)

def address_class(address: str) -> str:
    """`private` | `cgnat_vpn` | `mdns` | `public` | `unknown` of one candidate address (an IP literal or a name)."""
    text = (address or "").strip().strip("[]").lower()
    if not text:
        return "unknown"
    if text.endswith(".local"):
        return "mdns"
    try:
        ip = ipaddress.ip_address(text.split("%", 1)[0])
    except ValueError:
        # a DNS name (a configured candidate such as `cam.example.com:8555`): it resolves outside the site, so it counts as public
        return "public" if re.fullmatch(r"[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?", text) and "." in text else "unknown"
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    if any(ip in net for net in _PRIVATE_NETS if net.version == ip.version):
        return "private"
    if ip.version == 4 and ip in _CGNAT:
        return "cgnat_vpn"
    return "public"


def parse_candidate(line: str) -> dict[str, Any] | None:
    """One ICE candidate line (`candidate:...` or an SDP `a=candidate:...`): {protocol, address, port, type}, or None."""
    m = _CAND_RE.search(line or "")
    if not m:
        return None
    return {"protocol": m.group(1).lower(), "address": m.group(2), "port": int(m.group(3)), "type": m.group(4).lower()}


def classify(cand: dict[str, Any], listen_port: int | None = DEFAULT_LISTEN_PORT) -> str:
    """The class of one parsed candidate (see the module text)."""
    if cand.get("type") == "relay":
        return "relay"
    kind = address_class(str(cand.get("address") or ""))
    if kind == "public":
        return "public_fixed" if listen_port and cand.get("port") == listen_port else "public_random"
    return kind if kind in CLASSES else "private"


def candidates_in_sdp(sdp: str) -> list[dict[str, Any]]:
    out = []
    for line in (sdp or "").splitlines():
        if "candidate:" in line:
            c = parse_candidate(line.strip())
            if c:
                out.append(c)
    return out


def class_counts(cands: Iterable[dict[str, Any]], listen_port: int | None = DEFAULT_LISTEN_PORT) -> dict[str, int]:
    counts: dict[str, int] = {}
    for c in cands:
        k = classify(c, listen_port)
        counts[k] = counts.get(k, 0) + 1
    return counts


# ---------------------------------------------------------------- go2rtc's configuration (the `webrtc:` section only)

def _scalar(value: str) -> str:
    v = value.strip()
    if " #" in v:
        v = v.split(" #", 1)[0].rstrip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
        v = v[1:-1]
    return v.strip()


def _flow_list(value: str) -> list[str] | None:
    v = value.strip()
    if not (v.startswith("[") and v.endswith("]")):
        return None
    return [_scalar(x) for x in v[1:-1].split(",") if _scalar(x)]


def _port_of(listen: str | None) -> int | None:
    m = re.search(r":(\d{1,5})$", (listen or "").strip())
    if not m:
        return None
    port = int(m.group(1))
    return port if 0 < port < 65536 else None


def parse_webrtc_config(text: str) -> dict[str, Any]:
    """The `webrtc:` section of go2rtc's YAML: {present, listen_port, candidates [str], ice_urls [str]}. A small indentation reader for
    the shapes go2rtc documents (block and flow lists, `urls` as a scalar or a list); every other section is skipped unread."""
    out: dict[str, Any] = {"present": False, "listen_port": DEFAULT_LISTEN_PORT, "candidates": [], "ice_urls": []}
    lines = (text or "").splitlines()
    i = 0
    while i < len(lines) and not re.match(r"^webrtc:\s*(#.*)?$", lines[i]):
        i += 1
    if i == len(lines):
        return out
    out["present"] = True
    key = ""
    key_indent = -1
    for raw in lines[i + 1:]:
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        if indent == 0:
            break  # the next top-level section
        line = raw.strip()
        m = re.match(r"^([A-Za-z_]+):\s*(.*)$", line)
        if m and (key_indent < 0 or indent <= key_indent):
            key, rest = m.group(1), m.group(2)
            key_indent = indent
            if key == "listen":
                out["listen_port"] = _port_of(_scalar(rest))
            elif key == "candidates":
                out["candidates"].extend(_flow_list(rest) or ([] if not _scalar(rest) else [_scalar(rest)]))
            elif key == "ice_servers":
                pass
            continue
        if key == "candidates" and line.startswith("-"):
            v = _scalar(line[1:])
            if v:
                out["candidates"].append(v)
        elif key == "ice_servers":
            m2 = re.match(r"^-?\s*urls:\s*(.*)$", line)
            if m2:
                flow = _flow_list(m2.group(1))
                out["ice_urls"].extend(flow if flow is not None else ([_scalar(m2.group(1))] if _scalar(m2.group(1)) else []))
            elif line.startswith("-") and key_indent >= 0:
                v = _scalar(line[1:])
                if re.match(r"^(stun|stuns|turn|turns):", v):
                    out["ice_urls"].append(v)
    return out


def configured_class(entry: str, listen_port: int | None) -> str:
    """The class of one configured `webrtc.candidates` entry: `stun:8555` (the public address learnt by STUN, on that port), `host:port`
    or a bare host (go2rtc then uses the listen port)."""
    e = (entry or "").strip()
    m = re.fullmatch(r"stun:(\d{1,5})", e)
    if m:
        return "public_fixed" if listen_port and int(m.group(1)) == listen_port else "public_random"
    if e.startswith("["):  # [IPv6]:port or [IPv6]
        m = re.fullmatch(r"\[([^\]]+)\](?::(\d{1,5}))?", e)
    elif e.count(":") >= 2:  # a bare IPv6 address (no port possible)
        m = re.fullmatch(r"([0-9A-Fa-f:.%]+)()", e)
    else:
        m = re.fullmatch(r"([^:]+)(?::(\d{1,5}))?", e)
    if not m:
        return "private"
    host, port = m.group(1), m.group(2)
    port_n = int(port) if port else listen_port
    kind = address_class(host)
    if kind == "public":
        return "public_fixed" if listen_port and port_n == listen_port else "public_random"
    return kind if kind in CLASSES else "private"


def has_turn(urls: Iterable[str]) -> bool:
    return any(str(u).strip().lower().startswith(("turn:", "turns:")) for u in urls)


# ---------------------------------------------------------------- what live sessions showed

class Observed:
    """The candidate classes go2rtc advertised in the last OBSERVED_SESSIONS WebRTC sessions, and the players' ICE timeouts per channel.
    In memory only (since Arx started); classes and times, never an address."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.sessions: deque[dict[str, Any]] = deque(maxlen=OBSERVED_SESSIONS)
        # (when, viewer) of every counted miss; the viewer is the signed-in user of the socket (None: not known - counted as one viewer)
        self.timeouts: dict[str, deque[tuple[float, str | None]]] = {c: deque(maxlen=200) for c in CHANNELS}
        self.viewer_last: dict[str, float] = {}  # viewer -> when their last counted ICE miss was (pruned past VIEWER_MISS_INTERVAL_S)

    def reset(self) -> None:
        with self._lock:
            self.sessions.clear()
            for d in self.timeouts.values():
                d.clear()
            self.viewer_last.clear()

    def note_session(self, classes: dict[str, int], now: float | None = None) -> None:
        if not classes:
            return
        with self._lock:
            self.sessions.append({"at": time.time() if now is None else now, "classes": dict(classes)})

    def note_ice_timeout(self, channel: str, now: float | None = None, viewer: str | None = None) -> bool:
        """Count one ICE miss a player reported. `viewer` (the signed-in user of the live socket): their misses count at most once per
        VIEWER_MISS_INTERVAL_S, whatever the number of sockets or sign-in sessions (SEC-2600-LOW finding 9). Returns whether it counted."""
        t = time.time() if now is None else now
        with self._lock:
            if viewer is not None:
                last = self.viewer_last.get(viewer)
                if last is not None and 0 <= t - last < VIEWER_MISS_INTERVAL_S:
                    return False
                for v in [v for v, at in self.viewer_last.items() if t - at >= VIEWER_MISS_INTERVAL_S]:
                    del self.viewer_last[v]
                self.viewer_last[viewer] = t
            self.timeouts["remote" if channel == "remote" else "local"].append((t, viewer))
            return True

    def view(self, now: float | None = None) -> dict[str, Any]:
        t = time.time() if now is None else now
        with self._lock:
            sessions = list(self.sessions)
            timeouts = {c: [x for x in d if t - x[0] <= TIMEOUT_WINDOW_S] for c, d in self.timeouts.items()}
        union: dict[str, int] = {}
        for s in sessions:
            for k, n in s["classes"].items():
                union[k] = max(union.get(k, 0), n)
        return {
            "sessions": len(sessions),
            "last_at": max((s["at"] for s in sessions), default=None),
            "classes": union,
            "ice_timeouts": {c: len(v) for c, v in timeouts.items()},
            # the number of different viewers behind those misses, both channels together (REVIEW-2600B finding 4)
            "ice_timeout_viewers": len({viewer for v in timeouts.values() for _, viewer in v}),
            "last_ice_timeout_at": {c: (max(at for at, _ in v) if v else None) for c, v in timeouts.items()},
        }


OBSERVED = Observed()


class SessionWatch:
    """One live socket's view of go2rtc's WebRTC candidates (fed by services/live_diag.LiveDiag); `finish` files the classes once."""

    def __init__(self, listen_port: int | None = None) -> None:
        self.listen_port = listen_port if listen_port is not None else _cached_listen_port()
        self.counts: dict[str, int] = {}
        self.done = False

    def frame(self, kind: str, value: Any) -> None:
        if not isinstance(value, str):
            return
        if kind == "webrtc/answer":
            cands = candidates_in_sdp(value)
        elif kind == "webrtc/candidate":
            c = parse_candidate(value)
            cands = [c] if c else []
        else:
            return
        for k, n in class_counts(cands, self.listen_port).items():
            self.counts[k] = self.counts.get(k, 0) + n

    def finish(self) -> None:
        if not self.done:
            self.done = True
            OBSERVED.note_session(self.counts)


# ---------------------------------------------------------------- the verdict (pure)

def verdict(config: dict[str, Any] | None, observed: dict[str, Any], arx_turn: bool = False) -> dict[str, Any]:
    """{verdict, steps, notes, classes} from the parsed configuration (None = unknown), the observed sessions and whether Arx hands
    the players a TURN relay of its own (a later setting; False today).

    The players' ICE misses turn `outside_ok` into `outside_failing` only when at least FAILING_MIN_VIEWERS different viewers reported
    one in the window (`ice_timeout_viewers`; an `observed` without it counts as no viewer). Fewer keep `outside_ok` with the note
    `single_viewer_ice_timeout` (REVIEW-2600B finding 4)."""
    classes: dict[str, int] = dict(observed.get("classes") or {})
    listen_port = (config or {}).get("listen_port") or DEFAULT_LISTEN_PORT
    configured = [configured_class(e, listen_port) for e in (config or {}).get("candidates", [])]
    turn = arx_turn or has_turn((config or {}).get("ice_urls", [])) or classes.get("relay", 0) > 0
    fixed = "public_fixed" in configured or classes.get("public_fixed", 0) > 0
    # a viewer outside may come through the remote channel or through the ordinary interface over a tunnel: both count
    timeouts = sum(int(n or 0) for n in (observed.get("ice_timeouts") or {}).values())
    viewers = int(observed.get("ice_timeout_viewers") or 0)
    failing = bool(timeouts) and viewers >= FAILING_MIN_VIEWERS
    known = config is not None or int(observed.get("sessions") or 0) > 0
    steps: list[str] = []
    notes: list[str] = []
    if turn:
        v = "outside_relay"
    elif fixed:
        v = "outside_failing" if failing else "outside_ok"
        steps = ["check_forward", "turn_relay"] if failing else ["check_forward"]
        if timeouts and not failing:
            notes = ["single_viewer_ice_timeout"]
    elif known:
        v = "inside_only"
        steps = ["forward_port", "add_candidate", "turn_relay"]
    else:
        v = "unknown"
        steps = ["open_live_once"]
    return {"verdict": v, "steps": steps, "notes": notes, "listen_port": listen_port, "configured_classes": sorted(set(configured)), "turn": turn}


# ---------------------------------------------------------------- the report (one read of go2rtc's configuration, cached)

READER: Any = None  # tests: a stand-in for _read_config(settings) -> (status, text)
_lock = threading.Lock()
_cache: dict[str, Any] = {"at": 0.0, "config": None, "state": "unknown"}


def _cached_listen_port() -> int:
    with _lock:
        cfg = _cache.get("config")
    return int(cfg.get("listen_port") or DEFAULT_LISTEN_PORT) if isinstance(cfg, dict) else DEFAULT_LISTEN_PORT


def _read_config(settings: Any) -> tuple[int, str]:
    if READER is not None:
        return READER(settings)
    from .go2rtc import Go2rtc

    status, body = Go2rtc(settings).fetch_capped("/api/config", {}, CONFIG_CAP, CONFIG_TIMEOUT_S)
    if status == 200 and len(body) > CONFIG_CAP:
        return 413, ""
    return status, body.decode("utf-8", "replace") if status == 200 else ""


def config_view(settings: Any, fresh: bool = False) -> tuple[dict[str, Any] | None, str]:
    """(parsed `webrtc:` section or None, state): `read` | `no_file` (go2rtc has no configuration file / no config API) |
    `forbidden` | `unreachable` | `not_configured`. Network: never under a DB connection."""
    now = time.monotonic()
    with _lock:
        if not fresh and _cache["at"] and now - _cache["at"] < CONFIG_CACHE_S:
            return _cache["config"], _cache["state"]
    if not getattr(settings, "go2rtc_url", None):
        cfg, state = None, "not_configured"
    else:
        try:
            status, text = _read_config(settings)
        except Exception:  # noqa: BLE001 - the adapter's ApiError (go2rtc down) or anything unexpected: the check says unknown
            status, text = 0, ""
        if status == 200:
            cfg, state = parse_webrtc_config(text), "read"
        elif status in (401, 403):
            cfg, state = None, "forbidden"
        elif status in (404, 405, 501):
            cfg, state = None, "no_file"
        else:
            cfg, state = None, "unreachable"
        # the configuration text holds stream sources with credentials: only the parsed `webrtc:` section leaves this function
    with _lock:
        _cache.update(at=time.monotonic(), config=cfg, state=state)
    return cfg, state


def report(settings: Any, fresh: bool = False, arx_turn: bool = False) -> dict[str, Any]:
    """The administrator's "WebRTC from outside" check (routers/video_services.py)."""
    cfg, state = config_view(settings, fresh)
    obs = OBSERVED.view()
    out = verdict(cfg, obs, arx_turn=arx_turn)

    def _iso(ts: float | None) -> str | None:
        return iso_utc(dt.datetime.fromtimestamp(ts, dt.timezone.utc)) if ts else None

    return {
        **out,
        "config": {
            "state": state,
            "webrtc_section": bool(cfg and cfg.get("present")),
            "candidates": len((cfg or {}).get("candidates", [])),
            "ice_servers": len((cfg or {}).get("ice_urls", [])),
        },
        "observed": {
            "sessions": obs["sessions"],
            "last_at": _iso(obs["last_at"]),
            "classes": {k: obs["classes"][k] for k in CLASSES if obs["classes"].get(k)},
            "ice_timeouts": obs["ice_timeouts"],
            "ice_timeout_viewers": obs["ice_timeout_viewers"],
            "last_ice_timeout_at": {c: _iso(v) for c, v in obs["last_ice_timeout_at"].items()},
        },
    }


def reset_for_tests() -> None:
    OBSERVED.reset()
    with _lock:
        _cache.update(at=0.0, config=None, state="unknown")


register_reset(__name__, ("OBSERVED", "_cache"), reset_for_tests)
