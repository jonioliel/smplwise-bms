"""Response models of routers/video_services.py (RELEASE-2590-ALL: the WEBRTC-REACH-2590 route got its model at the combined merge,
so the response-model ratchet stays at its baseline; scripts/wire_ratchet.py)."""
from __future__ import annotations

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by the ratchet, scripts/wire_ratchet.py, until they are modelled)
UNMODELLED: frozenset[str] = frozenset({
    'GET /system/video-services',
    'PUT /system/video-services/selection',
    'DELETE /system/video-services/selection',
})


class VideoServicesWebrtcReachConfig(ExactModel):
    state: str
    webrtc_section: bool
    candidates: int
    ice_servers: int


class VideoServicesWebrtcReachChannelCounts(ExactModel):
    local: int
    remote: int


class VideoServicesWebrtcReachChannelTimes(ExactModel):
    local: str | None
    remote: str | None


class VideoServicesWebrtcReachObserved(ExactModel):
    sessions: int
    last_at: str | None
    classes: dict[str, int]
    ice_timeouts: VideoServicesWebrtcReachChannelCounts
    ice_timeout_viewers: int  # REVIEW-2600B finding 4: different viewers behind the misses
    last_ice_timeout_at: VideoServicesWebrtcReachChannelTimes


class VideoServicesWebrtcReach(ExactModel):
    """GET /system/video-services/webrtc-reach (WEBRTC-REACH-2590, services/webrtc_reach.report): classes, counts and the WebRTC port
    only, never an address."""
    verdict: str
    steps: list[str]
    notes: list[str]  # REVIEW-2600B finding 4: `single_viewer_ice_timeout`
    listen_port: int
    configured_classes: list[str]
    turn: bool
    config: VideoServicesWebrtcReachConfig
    observed: VideoServicesWebrtcReachObserved
