"""Response models of routers/viewing_report.py (VIEWING-REPORT-2640: the camera viewing report)."""
from __future__ import annotations

from pydantic import Field

from . import ExactModel, Num

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"GET /reports/viewing.csv", "GET /reports/viewing.pdf"})
# JSON routes without a model yet (none)
UNMODELLED: frozenset[str] = frozenset()


class ViewingPeriod(ExactModel):
    """The local days asked for, in the installation's zone, and what the retention allowed to be read."""
    from_: str = Field(alias="from")
    to: str
    zone: str
    from_utc: str
    to_utc: str
    days: Num
    read_from_utc: str
    clamped: bool
    earliest: str
    retention_days: Num
    generated_at: str
    generated_local: str


class ViewingFilters(ExactModel):
    user: str | None
    camera: str | None
    area: str | None
    kinds: list[str]


class ViewingTotals(ExactModel):
    sessions: Num
    live_sessions: Num
    playback_sessions: Num
    live_seconds: Num
    playback_seconds: Num
    watch_seconds: Num
    exports: Num
    downloads: Num
    deletions: Num
    refused: Num
    users: Num
    cameras: Num
    open: Num
    unclosed: Num
    estimated: Num
    lines: Num


class ViewingUser(ExactModel):
    """One person of the per-person table; `removed` = no longer a user of the installation (then never `active`)."""
    user_id: str
    name: str
    username: str
    active: bool
    removed: bool
    sessions: Num
    live_sessions: Num
    playback_sessions: Num
    live_seconds: Num
    playback_seconds: Num
    watch_seconds: Num
    exports: Num
    downloads: Num
    refused: Num
    last_at: str | None
    cameras: Num


class ViewingCamera(ExactModel):
    camera: str
    camera_kind: str
    name: str
    place: str
    removed: bool
    sessions: Num
    live_sessions: Num
    playback_sessions: Num
    live_seconds: Num
    playback_seconds: Num
    watch_seconds: Num
    exports: Num
    downloads: Num
    refused: Num
    last_at: str | None
    users: Num


class ViewingLine(ExactModel):
    """One view (live / playback session) or one action (export step, refusal). `start` is null for a playback stop whose start row was
    never read (`start_before`: the start is unknown and the line counts no time); `user_id` and `user` are empty for a row no person acted
    in (the system)."""
    kind: str
    state: str
    start: str | None
    end: str | None
    seconds: Num | None
    inside_seconds: Num
    user_id: str
    user: str
    camera: str
    camera_kind: str
    camera_name: str
    place: str
    removed: bool
    remote: bool
    action: str | None = None
    reason: str | None = None
    media_from: str | None = None
    media_to: str | None = None
    seeks: Num | None = None
    group: bool | None = None
    start_before: bool | None = None


class ViewingUserOption(ExactModel):
    id: str
    name: str
    active: bool


class ViewingCameraOption(ExactModel):
    id: str
    name: str
    kind: str
    place: str


class ViewingAreaOption(ExactModel):
    id: str
    name: str
    level: Num


class ViewingOptions(ExactModel):
    users: list[ViewingUserOption]
    cameras: list[ViewingCameraOption]
    areas: list[ViewingAreaOption]


class ViewingReport(ExactModel):
    """The report: totals, per person, per camera, the newest lines and the filter choices the reader may use."""
    period: ViewingPeriod
    filters: ViewingFilters
    totals: ViewingTotals
    by_user: list[ViewingUser]
    by_camera: list[ViewingCamera]
    lines: list[ViewingLine]
    lines_total: Num
    truncated: bool
    options: ViewingOptions
