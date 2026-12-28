"""VIDEO-TRANSPORT-2400 (lab audit 2026-11-04, finding 8): what one live session's sockets said, so a session that ends in under a
second is explainable from Arx's own log and audit row.

Before this, every session ended `client_closed` and go2rtc's error frames (text) were neither logged nor counted - a station
stream that failed at once looked exactly like a viewer who closed the drawer. `LiveDiag` watches the relay (it never changes a
frame) and adds to the `video.live.stop` row:
- `transport`: what go2rtc answered on this socket (`webrtc` = a `webrtc/answer`, `mse` = its `mse` codec line); none when go2rtc
  failed before answering (the error frame says why);
- `ttff_ms`: the first media byte after the socket opened (MSE; WebRTC media flows outside the socket - `answer_ms` instead);
- `upstream_error` / `upstream_error_text`: go2rtc's first error frame, classified and SANITIZED - addresses, URLs and anything
  after `@` are replaced (a source URL can carry the station's credentials), the text is bounded. Never the raw frame.

COLOR-FOLLOWUP-2621 (M1): two facts of go2rtc's error frames for the colour fix's codec guard (`start_outcome`, read by
services/colour_evidence.note_session) - whether ffmpeg's words name a bitstream filter (`filter_error`) and whether go2rtc says its
producer ran but its codecs did not suit the viewer (`producer_ran`). Booleans only; the text itself is kept as before (sanitized).

WEBRTC-REACH-2590: the ICE candidates go2rtc offers (in its `webrtc/answer` SDP and its trickled `webrtc/candidate` frames) are handed
to services/webrtc_reach.SessionWatch, which keeps their CLASSES only (private / VPN / public on the WebRTC port / public on a random
port / relay) for the administrator's "WebRTC from outside" check; filed once, when the session's details are read. No address is kept.
"""
from __future__ import annotations

import json
import re
import time
from typing import Any

MAX_TEXT = 120

_URL = re.compile(r"[a-zA-Z][a-zA-Z0-9+.-]*://\S+")
_CRED = re.compile(r"\S+:\S*@\S+")
_IPV4 = re.compile(r"\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b")
_IPV6 = re.compile(r"\[[0-9a-fA-F:]+\](?::\d+)?|\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{1,4}\b")
_DIAL = re.compile(r"\b(dial|lookup|read|write)\s+(tcp|udp)\S*\s+\S+", re.IGNORECASE)
_MAC = re.compile(r"\b[0-9a-fA-F]{2}(?::[0-9a-fA-F]{2}){5}\b")
_SERIAL = re.compile(r"\b[A-Z0-9]{16,}\b")

_CLASSES: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("auth", re.compile(r"user/pass|unauthori[sz]ed|\b401\b|forbidden|\b403\b|authentication", re.IGNORECASE)),
    ("timeout", re.compile(r"timeout|timed out|deadline", re.IGNORECASE)),
    ("refused", re.compile(r"refused|unreachable|no route|reset by peer", re.IGNORECASE)),
    ("codecs", re.compile(r"codec", re.IGNORECASE)),
    ("not_found", re.compile(r"not found|\b404\b|no such|can't find|unknown stream", re.IGNORECASE)),
    ("busy", re.compile(r"busy|\b453\b|not enough bandwidth|too many|limit", re.IGNORECASE)),
    ("eof", re.compile(r"\beof\b|closed", re.IGNORECASE)),
)


# COLOR-FOLLOWUP-2621 (M1): ffmpeg's own words when a bitstream filter cannot run on the stream ("... is not supported by the bitstream
# filter ...", "Error initializing bitstream filter", "Unknown bitstream filter"); a source's options never contain them (`-bsf:v`)
_FILTER_WORDS = re.compile(r"bitstream filter", re.IGNORECASE)
# go2rtc's error when its producer ran but its tracks do not suit the consumer (streams.formatError, no producer error): the source started
_PRODUCER_RAN = re.compile(r"codecs not matched", re.IGNORECASE)
# REVIEW-FIXES-2631 (review 2630 M2): the viewer's requests that ask go2rtc to start the stream (go2rtc api/ws: `mse`, `webrtc/offer`,
# and the older single-message `webrtc`; the players: components/sw-live-player.ts, screens/video-conn-test.ts)
ASK_TYPES = frozenset({"mse", "webrtc/offer", "webrtc"})


def sanitize(text: str) -> str:
    """A go2rtc error text with no address, URL, credential, MAC or serial left; bounded to MAX_TEXT characters."""
    t = str(text or "")
    t = _URL.sub("<url>", t)
    t = _CRED.sub("<cred>", t)
    t = _DIAL.sub(lambda m: f"{m.group(1)} {m.group(2)} <host>", t)
    t = _IPV6.sub("<host>", t)
    t = _IPV4.sub("<host>", t)
    t = _MAC.sub("<mac>", t)
    t = _SERIAL.sub("<id>", t)
    t = "".join(ch if ch.isprintable() else " " for ch in t).strip()
    return t[:MAX_TEXT]


def classify(text: str) -> str:
    for code, pattern in _CLASSES:
        if pattern.search(text or ""):
            return code
    return "other"


# MAIN-REFUSED-SUB-2840: the recorder's own answer that it gives no (more) such stream. Measured: a recorder with nine main
# streams open answers every further main request `404 Stream Not Found`; 453 is RTSP's own code for the same. The status code is
# required: go2rtc says "stream not found" itself when it does not hold the stream, and then the recorder was never asked.
_RECORDER_REFUSED = re.compile(r"\b(?:404|453)\b")


def recorder_refused(text: str) -> bool:
    """Does this go2rtc error say that the recorder answered and refused the stream? (Read on the raw text; an address never counts.)"""
    return bool(_RECORDER_REFUSED.search(_URL.sub(" ", str(text or ""))))


class LiveDiag:
    """Fed by the relay (go2rtc's frames towards the browser); read once at the end of the session (`details`)."""

    def __init__(self, now: float | None = None) -> None:
        self.opened = time.monotonic() if now is None else now
        self.transport = ""
        self.ttff_ms: int | None = None
        self.answer_ms: int | None = None
        self.error_code = ""
        self.error_text = ""
        self.errors = 0
        self.filter_error = False  # COLOR-FOLLOWUP-2621 (M1): an error frame named a bitstream filter (ffmpeg's words)
        self.producer_ran = False  # an error frame said go2rtc's producer ran (`codecs not matched`)
        self.reach: Any = None  # WEBRTC-REACH-2590: services/webrtc_reach.SessionWatch, made on go2rtc's first WebRTC frame
        self.asked_at: float | None = None  # REVIEW-FIXES-2631 (review 2630 M2): when the viewer's stream request went upstream

    def _ms(self, now: float | None) -> int:
        return max(0, int(((time.monotonic() if now is None else now) - self.opened) * 1000))

    def up_text(self, text: str, now: float | None = None) -> None:
        """A text frame from the viewer, already forwarded to go2rtc (services/relay.relay_ws `on_up`). Review 2630 M2: the first stream
        request - `mse`, `webrtc/offer`, or go2rtc's older single-message `webrtc` - is when go2rtc was asked to start the stream; only
        the time since then is "waiting for go2rtc's answer". Kept: the time only, never the frame."""
        if self.asked_at is not None:
            return
        msg = _parse(text)
        if isinstance(msg, dict) and msg.get("type") in ASK_TYPES:
            self.asked_at = time.monotonic() if now is None else now

    def asked_seconds(self, now: float | None = None) -> float | None:
        """Seconds since the viewer's stream request went upstream (None: it never asked - an idle or stalled client)."""
        if self.asked_at is None:
            return None
        return max(0.0, (time.monotonic() if now is None else now) - self.asked_at)

    def down_text(self, text: str, now: float | None = None) -> None:
        """A text frame from go2rtc (seen BEFORE any rewrite that hides it from the browser)."""
        msg = _parse(text)
        kind = msg.get("type") if isinstance(msg, dict) else None
        if kind in ("webrtc/answer", "webrtc/candidate"):
            self._watch_candidates(kind, msg.get("value"))
        if kind == "webrtc/answer" and self.answer_ms is None:
            self.answer_ms = self._ms(now)
            self.transport = self.transport or "webrtc"
        elif kind == "mse":
            self.transport = self.transport or "mse"
        elif kind == "error":
            self.errors += 1
            raw = msg.get("value") if isinstance(msg.get("value"), str) else ""
            self.filter_error = self.filter_error or bool(_FILTER_WORDS.search(raw))
            self.producer_ran = self.producer_ran or bool(_PRODUCER_RAN.search(raw))
            if not self.error_code:
                self.error_text = sanitize(raw)
                self.error_code = classify(raw)

    def _watch_candidates(self, kind: str, value: Any) -> None:
        try:
            if self.reach is None:
                from .webrtc_reach import SessionWatch

                self.reach = SessionWatch()
            self.reach.frame(kind, value)
        except Exception:  # noqa: BLE001 - the reach check is a by-product; it never breaks a session's diagnostics
            pass

    def down_bytes(self, now: float | None = None) -> None:
        if self.ttff_ms is None:
            self.ttff_ms = self._ms(now)

    def start_outcome(self) -> dict[str, Any]:
        """COLOR-FOLLOWUP-2621 (M1): did go2rtc start the stream for this socket - its answer (`answered`), else its first error's class
        and the two facts above (services/colour_evidence.note_session)."""
        return {"answered": bool(self.transport), "error_class": self.error_code or None, "filter_error": self.filter_error,
                "producer_ran": self.producer_ran}

    def details(self) -> dict[str, Any]:
        if self.reach is not None:
            self.reach.finish()  # once per session (idempotent): the classes go2rtc offered, for the reach check
        out: dict[str, Any] = {"transport": self.transport or None}
        if self.ttff_ms is not None:
            out["ttff_ms"] = self.ttff_ms
        if self.answer_ms is not None:
            out["answer_ms"] = self.answer_ms
        if self.error_code:
            out["upstream_error"] = self.error_code
            out["upstream_error_text"] = self.error_text
            if self.errors > 1:
                out["upstream_errors"] = self.errors
        return out


def _parse(text: str) -> Any:
    try:
        return json.loads(text)
    except (ValueError, TypeError):
        return None
