"""Bidirectional WebSocket relay between an authorized browser socket and go2rtc's `/api/ws`.

Used by the live endpoint and by playback sessions. The browser never learns the upstream address;
binary media frames are counted through `on_down`. Returns a short reason string when either side
closes; raises for upstream failures so the caller can tell the client."""
from __future__ import annotations

import asyncio
import contextlib
import json
from typing import Any, Awaitable, Callable

from fastapi import WebSocket

# VIDEO-SECFIX-2520 (deep review V-01): the fixed code a viewer receives in place of go2rtc's own error text
UPSTREAM_ERROR = "upstream_error"
# MAIN-REFUSED-SUB-2840: the same for a recorder that refused a camera's main stream (the player then plays the sub stream)
RECORDER_REFUSED = "recorder_refused"
RECORDER_REFUSED_FRAME = json.dumps({"type": "error", "value": RECORDER_REFUSED})
# MAIN-UNAVAILABLE-2870: the same answer for a camera whose recorder never said that it has a main stream: it may have none at all
MAIN_UNAVAILABLE_FRAME = json.dumps({"type": "error", "value": "main_unavailable"})
MAIN_REFUSED_FRAMES = (RECORDER_REFUSED_FRAME, MAIN_UNAVAILABLE_FRAME)


def sanitize_upstream_frame(text: str, *, error_value: str = UPSTREAM_ERROR, on_error: Callable[[], None] | None = None) -> str | None:
    """VIDEO-SECFIX-2520 (deep review V-01): the ONE rule for a go2rtc text frame on its way to a viewer, on every relay route -
    a recorder camera's and a manual-source camera's live socket, the playback socket, a Home Assistant camera
    (ha_camera_streams.sanitize_frame) and an intercom station (routers/intercom_media).

    go2rtc's `error` frames carry go2rtc's own error text: a failed dial names the device's address and port, and the stderr of
    an `ffmpeg:` source can name its whole RTSP URL with the recorder's user name and password. Such a frame becomes the fixed
    `{"type":"error","value":<error_value>}` (`on_error` runs first); its text is never forwarded - the server keeps only the
    sanitized, classified form (services/live_diag.py). A text frame that is not a JSON object is dropped: go2rtc's signalling
    is JSON objects, anything else is text nobody vetted. Every other frame passes unchanged. Never raises."""
    try:
        msg = json.loads(text)
    except (ValueError, TypeError, RecursionError):
        return None
    if not isinstance(msg, dict):
        return None
    if msg.get("type") == "error":
        if on_error is not None:
            with contextlib.suppress(Exception):
                on_error()
        return json.dumps({"type": "error", "value": error_value})
    return text


def sanitize_main_frame(text: str, *, has_main: bool) -> str | None:
    """MAIN-REFUSED-SUB-2840: `sanitize_upstream_frame` for the MAIN stream of a recorder camera - the recorder's own refusal
    (services/live_diag.recorder_refused) gets its own fixed code; the text itself is never forwarded either way. `has_main`: the recorder
    said that the camera has a main stream, so the refusal is about its limit and not about a stream that does not exist."""
    from .live_diag import recorder_refused

    refused = False
    with contextlib.suppress(ValueError, TypeError, RecursionError):
        msg = json.loads(text)
        refused = isinstance(msg, dict) and msg.get("type") == "error" and isinstance(msg.get("value"), str) and recorder_refused(msg["value"])
    if refused:
        return RECORDER_REFUSED_FRAME if has_main else MAIN_UNAVAILABLE_FRAME
    return sanitize_upstream_frame(text)


async def close_with_error(websocket: WebSocket, frame: str | dict[str, Any], code: int | None, *, close_apart: bool = False) -> None:
    """CR-LIVE-SOCKET-CAPS (03:F19): the one "tell the socket why, then close it" step - accept the socket if it is still
    connecting (a close before accept is a bare handshake failure, and HA ingress turns a bare close code into 1000), send ONE
    text frame (a dict goes out as JSON with Hebrew kept readable; a string as it is), then close with `code`. Nothing here
    raises: a socket that is already gone is not an error.
    `code` None: no close - the caller ends the socket its own way (it raises WebSocketException).
    `close_apart`: the close is tried even when the accept or the frame failed (the playback "replaced" close)."""
    with contextlib.suppress(Exception):
        if websocket.client_state.name == "CONNECTING":
            await websocket.accept()
        await websocket.send_text(frame if isinstance(frame, str) else json.dumps(frame, ensure_ascii=False))
        if code is not None and not close_apart:
            await websocket.close(code=code)
    if code is not None and close_apart:
        with contextlib.suppress(Exception):
            await websocket.close(code=code)


async def relay_ws(websocket: WebSocket, upstream_url: str, headers: dict[str, str], on_down: Callable[[int], None], should_stop: Callable[[], bool] | None = None,
                   on_text: Callable[[str], str | None] | None = None, stop_event: asyncio.Event | None = None,
                   close_timeout: float | None = None, on_bytes: Callable[[bytes], bool] | None = None,
                   on_up: Callable[[str | bytes], None] | None = None) -> str:
    """`on_bytes` (COLOR-FOLLOWUP-2621): sees the binary frames from go2rtc, unchanged, until it returns False (or raises) - then it is
    not called again; it never alters, delays or drops a frame (the live route reads the SPS of the MSE init segment with it).
    `on_up` (REVIEW-FIXES-2631, review 2630 M2): sees each frame from the browser AFTER it was forwarded to go2rtc, unchanged - the live
    route notes when the viewer asked for the stream; an observer that raises is not called again and never breaks the relay.
    `on_text`: sees every text frame from go2rtc before it reaches the browser and returns the text to send (None drops it).
    VIDEO-SECFIX-2520: None means `sanitize_upstream_frame` - go2rtc's error texts never reach a viewer on any route (a caller
    that needs its own code or side effect passes a function built on that same sanitizer).
    `stop_event` (PLAYBACK-SCRUB-2341): set from another thread (loop.call_soon_threadsafe) to stop at once - a seek waits for this
    relay to return, i.e. for its upstream socket to be closed by the `async with` below, before it deletes the go2rtc stream.
    `close_timeout`: how long the close handshake with go2rtc may take before the connection is dropped (None = the library's 10 s);
    a stopped relay stops reading, so a go2rtc still sending media can hold the handshake up - playback bounds it below the seek's wait."""
    import websockets

    extra = {"close_timeout": close_timeout} if close_timeout is not None else {}
    async with websockets.connect(upstream_url, additional_headers=headers, max_size=None, open_timeout=8, ping_interval=20, **extra) as upstream:

        async def pump_down() -> str:
            observe = on_bytes
            async for msg in upstream:
                if isinstance(msg, (bytes, bytearray)):
                    if observe is not None:
                        try:
                            if observe(bytes(msg)) is False:
                                observe = None
                        except Exception:  # noqa: BLE001 - an observer never breaks the relay
                            observe = None
                    on_down(len(msg))
                    await websocket.send_bytes(bytes(msg))
                else:
                    text = (on_text or sanitize_upstream_frame)(msg)
                    if text is not None:
                        await websocket.send_text(text)
            return "upstream_closed"

        async def pump_up() -> str:
            observe = on_up
            while True:
                message = await websocket.receive()
                if message["type"] == "websocket.disconnect":
                    return "client_closed"
                payload = message.get("text")
                if payload is None:
                    payload = message.get("bytes")
                if payload is None:
                    continue
                await upstream.send(payload)
                if observe is not None:
                    try:
                        observe(payload)
                    except Exception:  # noqa: BLE001 - an observer never breaks the relay
                        observe = None

        async def watch() -> str:
            while True:
                await asyncio.sleep(1)
                if should_stop and should_stop():
                    return "superseded"

        async def stopped() -> str:
            assert stop_event is not None
            await stop_event.wait()
            return "superseded"

        tasks = [asyncio.create_task(pump_down()), asyncio.create_task(pump_up())]
        if should_stop:
            tasks.append(asyncio.create_task(watch()))
        if stop_event is not None:
            tasks.append(asyncio.create_task(stopped()))
        done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in pending:
            task.cancel()
            with contextlib.suppress(BaseException):
                await task
        reason = "ended"
        for task in done:
            exc = task.exception()
            reason = type(exc).__name__ if exc else str(task.result())
        return reason


RelayCallback = Callable[[], Awaitable[None]]
