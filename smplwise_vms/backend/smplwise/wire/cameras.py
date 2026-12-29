"""Response models of the camera registry API (routers/cameras.py, `/api/v1/cameras...`; T013, CR-024 multi-NVR, T075 detection zones,
T045 capability facts). Field order is the order the router builds its dicts in. The stored camera documents (`stream`, `encoding` from
`capabilities_json`, the media settings) are passed through as stored."""
from __future__ import annotations

from typing import Any, Literal

from . import WireModel
from .floor_sub_areas import SubAreaRef

# routes without a JSON body
NO_JSON = frozenset({"GET /cameras/{camera_id}/snapshot.jpg"})


class CameraRow(WireModel):
    """One camera as `routers/anchors.camera_row` builds it (the registry row; `name` = alias, else the NVR's name, else "ערוץ N")."""
    id: str
    recorder_id: str
    channel: int
    name: str
    name_source: str
    alias: str | None
    enabled: bool
    sort_order: int
    main_track: int | None
    sub_track: int | None
    status: str
    last_seen_at: str | None
    stream: Any = None
    """The stream summary the discovery stored (a stored document; absent from the stored capabilities = null)."""
    encoding: dict[str, Any] | None
    """CR-008 D7: the main / sub stream encodings and their WebRTC verdicts (the stored registry document)."""
    grid_col_span: int
    wall_hidden: bool


class CameraListed(CameraRow):
    """A camera in `GET /cameras`: the row plus what the caller may do with it (CR-024, NN5-F1B, CAMERA-STREAM-SOURCES-2410)."""
    can_view_live: bool
    recorder_enabled: bool
    recorder_name: str | None
    """The recorder's name - only when the installation has two or more recorders (null otherwise)."""
    live_kind: Literal["stream", "still"] = None
    """Only for a camera of a Frigate recorder: `still` when it has no restream Arx may pull."""
    video_source: Literal["manual", "nvr"]
    standalone: bool
    area_id: str | None = None
    """Only for a camera without a recorder: its home-platform area (null when none was chosen)."""
    floor_ids: list[str] = None
    """CAMWALL-SCALE-2590: the floors (of `CameraList.floors`) the camera is placed on - absent when it is on no floor the caller reads."""
    room_id: str = None
    """WALL-ROOMS-2630: the camera's room (an id of `CameraList.rooms`: a home-platform area) - absent when it is in no room."""


class CameraRecorderRef(WireModel):
    id: str
    name: str
    vendor: str | None


class CameraFloorRef(WireModel):
    """CAMWALL-SCALE-2590: a floor of the visible cameras, for the wall's area filter (the building's name leads when there are 2+)."""
    id: str
    name: str


class CameraRoomRef(WireModel):
    """WALL-ROOMS-2630: a room of the visible cameras (a home-platform area), for the wall's area tree (floors -> rooms)."""
    id: str
    name: str
    floor_id: str | None
    """Our floor the home mapping puts the room on - only when it is one of `CameraList.floors` (else null)."""
    sub_area: SubAreaRef = None  # FLOOR-SUBAREAS-2850


class CameraRecorder(WireModel):
    """The first recorder (`nvr-1`) of the installation."""
    id: str
    name: str
    model: str | None
    firmware: str | None
    last_seen_at: str | None


class CameraList(WireModel):
    cameras: list[CameraListed]
    recorders: list[CameraRecorderRef]
    """The recorders of the visible cameras (the operator screens show a recorder filter with two or more)."""
    recorder: CameraRecorder | None
    floors: list[CameraFloorRef] = None
    """CAMWALL-SCALE-2590: the floors the visible cameras are placed on (map anchors), the caller's readable floors only; absent when none."""
    rooms: list[CameraRoomRef] = None
    """WALL-ROOMS-2630: the rooms of the visible cameras, in the area registry's order; absent when no listed camera is in a room."""
    can_sync: bool
    media: dict[str, Any]
    """The media settings document (routers/settings.read_settings)."""


class CameraRoomName(WireModel):
    id: str
    name: str


class CameraRoomAuto(WireModel):
    """The room the camera gets without a manual choice: `home` (the area of its home-platform camera entity) or `standalone` (the area
    chosen when a camera without a recorder was added)."""
    id: str
    name: str
    source: Literal["standalone", "home"]


class CameraRoomChoice(WireModel):
    """A room the editor may choose: a known home-platform area; `floor_name` is the home platform's floor of the area (a picker group)."""
    id: str
    name: str
    floor_name: str | None


class CameraRoom(WireModel):
    """WALL-ROOMS-2630: `GET / PUT / DELETE /cameras/{camera_id}/room` - one camera's room for the editor (services/camera_rooms.detail)."""
    camera_id: str
    room: CameraRoomName | None
    """The room the lists show (null = none)."""
    source: Literal["manual", "standalone", "home"] | None
    """Why: `manual` (chosen by hand - also "no room" by hand, then `room` is null), `standalone`, `home`; null = no room and no choice."""
    automatic: CameraRoomAuto | None
    """What the camera gets without a manual choice (null = no room)."""
    manual: bool
    """A manual choice is stored (a choice whose area left the home platform is stored but not used: `source` is then the automatic one)."""
    choices: list[CameraRoomChoice]


class CameraSyncRecorder(WireModel):
    model: str | None
    firmware: str | None


class CameraSyncOutcome(WireModel):
    """One recorder's outcome in a sync of every recorder: `ok` plus its counts, or `ok: false` and the error code."""
    ok: bool
    channels: int = None
    created: int = None
    updated: int = None
    recorder_id: str = None
    recorder: CameraSyncRecorder = None
    error: str = None


class CameraSync(WireModel):
    """`POST /cameras/sync`: the discovery counts (services/autosync.sync_cameras); with several recorders the counts are the sums and
    `recorders` holds each one's outcome."""
    channels: int
    created: int
    updated: int
    recorder_id: str = None
    """The synced recorder (absent when a sync of several recorders had no successful one)."""
    recorder: CameraSyncRecorder | None
    recorders: dict[str, CameraSyncOutcome] = None


class CameraZoneFrame(WireModel):
    width: int
    height: int


class CameraZoneMotion(WireModel):
    """The motion grid (services/nvr.parse_motion_grid)."""
    enabled: bool
    region_type: str
    sensitivity: int | None
    rows: int
    cols: int
    cells: list[list[bool]]
    coverage_pct: float
    target_types: list[str]


class CameraZoneMaskRegion(WireModel):
    """NVRMASK-295: `enabled` is the parser's verdict (master on + polygon); `device_enabled` is the device's own flag."""
    id: str
    enabled: bool
    device_enabled: bool | None
    points: list[list[int]]


class CameraZoneMask(WireModel):
    enabled: bool
    normalized: CameraZoneFrame
    regions: list[CameraZoneMaskRegion]
    active_regions: int


class CameraZoneRegion(WireModel):
    id: str
    sensitivity: int
    points: list[list[int]]


class CameraZoneIntrusion(WireModel):
    enabled: bool
    normalized: CameraZoneFrame
    regions: list[CameraZoneRegion]


class CameraZoneLine(WireModel):
    id: str
    enabled: bool
    direction: str
    points: list[list[int]]


class CameraZoneLines(WireModel):
    enabled: bool
    normalized: CameraZoneFrame
    lines: list[CameraZoneLine]


class CameraSensitivityCaps(WireModel):
    min: int
    max: int
    step: int


class CameraZones(WireModel):
    """`GET /cameras/{id}/zones`: the camera's detection configuration as the NVR holds it (read-only, cached a minute). A source the
    device refuses or lacks is null, with its reason in `unsupported`."""
    camera_id: str
    channel: int
    source: Literal["nvr"]
    read_only: bool
    write_reason: str
    can_edit_motion: bool
    writes_enabled: bool
    sensitivity_caps: CameraSensitivityCaps | None
    fetched_at: str
    cached: bool
    motion: CameraZoneMotion | None
    privacy_mask: CameraZoneMask | None
    intrusion: CameraZoneIntrusion | None
    line_crossing: CameraZoneLines | None
    unsupported: dict[str, str]


class CameraWrites(WireModel):
    ptz_move: str
    preset_recall: str
    talk: str
    reason: str


class CameraPreset(WireModel):
    id: str
    name: str


class CameraPtz(WireModel):
    state: Literal["supported", "unsupported", "unknown"]
    reason: str | None
    presets: list[CameraPreset] | None
    preset_count: int | None


class CameraAudio(WireModel):
    state: Literal["available", "disabled", "unsupported", "unknown"]
    reason: str | None
    channel_id: str | None
    codec: str | None


class CameraCapabilities(WireModel):
    """`GET /cameras/{id}/capabilities`: what the NVR says this camera can do (read-only, cached five minutes) and the stored stream
    encodings with the Hebrew settings hint (`video`, from the last discovery)."""
    camera_id: str
    channel: int
    source: Literal["nvr"]
    read_only: bool
    writes: CameraWrites
    digital_zoom: Literal["browser_only"]
    fetched_at: str
    cached: bool
    ptz: CameraPtz
    audio: CameraAudio
    video: dict[str, Any] | None
    """The stored encodings document plus `hint` (null when the discovery stored none)."""

