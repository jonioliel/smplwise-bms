"""SUPPORT-WINDOW-2670: the answers of routers/support_window.py - the manager's card and the installer's own page. The one-time link is
answered once, to the administrator who asked for it; no password, hash or session is ever answered."""
from __future__ import annotations

from typing import Literal

from . import ExactModel, Num

# the diagnostics file is a download
NO_JSON = frozenset({"POST /support-window/diagnostics"})

Duration = Literal["2h", "1d", "1w"]
EndedReason = Literal["time", "manager", "installer", "sign_in_off", "restored", "startup"]


class SupportWindowCamera(ExactModel):
    id: str
    name: str
    seconds: int


class SupportWindowSummary(ExactModel):
    """What was done in the window, counted from the audit log."""
    sign_ins: int
    views: int
    checks: int
    diagnostics: int
    refused: int
    first_sign_in_at: str | None
    last_seen_at: str | None
    cameras: list[SupportWindowCamera]


class SupportWindow(ExactModel):
    id: str
    name: str
    username: str
    duration: Duration
    live: bool
    diagnostics: bool
    opened_by: str
    opened_at: str
    ends_at: str
    remaining_s: int  # seconds, by the server's guarded clock (services/support_windows.remaining); the client counts down from it
    signed_in: int
    ended_at: str | None
    ended_by: str | None
    ended_reason: EndedReason | None
    summary: SupportWindowSummary


class SupportWindows(ExactModel):
    sign_in_enabled: bool  # the product's own sign-in (`security.local_identity`): a window needs it, and never turns it on
    remote_enabled: bool
    can_open: bool
    public_url: str | None  # where the link points, when the system knows its outside address
    open: SupportWindow | None
    recent: list[SupportWindow]


class SupportWindowLink(ExactModel):
    path: str
    url: str | None
    expires_at: str


class SupportWindowOpened(ExactModel):
    window: SupportWindow
    link: SupportWindowLink


class SupportSession(ExactModel):
    """The window as its installer sees it."""
    name: str
    ends_at: str
    remaining_s: int
    live: bool
    diagnostics: bool


class SupportFinished(ExactModel):
    ended: bool


class SupportCheck(ExactModel):
    id: str
    label: str
    status: str
    level: str
    detail: str


class SupportRecorderApi(ExactModel):
    state: str | None
    text: str | None
    latency_ms: Num | None


class SupportRecorderDisks(ExactModel):
    state: str | None
    free_pct: Num | None
    count: int | None


class SupportRecorderRecording(ExactModel):
    state: str | None
    recording: int | None
    expected: int | None


class SupportRecorderChannels(ExactModel):
    state: str | None
    connected: int | None
    total: int | None
    disconnected: list[str]


class SupportRecorderClock(ExactModel):
    state: str | None
    drift_s: Num | None


class SupportRecorder(ExactModel):
    id: str
    name: str
    status: str
    checked_at: str | None
    vendor: str | None
    model: str | None
    firmware: str | None
    api: SupportRecorderApi
    disks: SupportRecorderDisks
    recording: SupportRecorderRecording
    channels: SupportRecorderChannels
    clock: SupportRecorderClock


class SupportCamera(ExactModel):
    id: str
    name: str
    channel: int | None
    recorder_id: str
    recorder_name: str
    status: str | None
    enabled: bool
    last_seen_at: str | None


class SupportTechnical(ExactModel):
    status: str
    level: str
    version: str
    mode: str
    uptime_s: Num
    checked_at: str
    checks: list[SupportCheck]
    recorders: list[SupportRecorder]
    cameras: list[SupportCamera]
