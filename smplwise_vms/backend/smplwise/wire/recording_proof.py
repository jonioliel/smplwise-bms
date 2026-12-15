"""Response models of routers/recording_proof.py (RECORDING-PROOF-2640)."""
from __future__ import annotations

from . import ExactModel, Num

# routes without a JSON body (none: the certificate's PDF is routers/recording_certificate.py's, RECORDING-CERT-2650)
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class RecordingProofProgress(ExactModel):
    checked: int
    total: int


class RecordingProofCounts(ExactModel):
    ok: int
    warn: int
    unknown: int
    excluded: int
    off: int
    gap: int
    below: int
    filling: int  # PROOF-FIX-2641: no gap, fewer days than the target because the recorder is new
    weaker: int  # PROOF-FIX-2641: the target is kept, but gaps within the day were not checked


class RecordingProofCamera(ExactModel):
    id: str
    name: str
    recorder_id: str
    state: str
    target_days: int
    day: str | None
    expect: str | None
    gap_state: str | None
    retention_state: str | None
    coverage: str | None
    day_s: int | None
    recorded_s: int | None
    gap_s: int | None
    longest_gap_s: int | None
    gaps: list[list[str]]
    days_kept: Num | None
    days_source: str | None
    oldest_at: str | None
    error: str | None
    checked_at: str | None
    weaker: bool  # PROOF-FIX-2641: gaps within the day were not checked that night


class RecordingProofResults(ExactModel):
    """RECORDING-PROOF-2640: per camera the newest night's result (gaps, days kept against the target), the night's progress and counts."""
    enabled: bool
    required_days: int
    gap_min: int
    check_hour: int
    timezone: str
    day: str
    next_check_at: str
    progress: RecordingProofProgress
    last_pass_at: str | None
    counts: RecordingProofCounts
    cameras: list[RecordingProofCamera]
    hidden: int  # REPORTS-SCOPE-2660: cameras a deny takes away from this reader - left out of `cameras`, `counts` and `progress`
    can_manage: bool
    can_certificate: bool


class RecordingProofCheck(RecordingProofResults):
    """RECORDING-PROOF-2640: yesterday is checked again from the next pass on (system.configure; at most every 10 minutes)."""
    checked: bool


class RecordingProofRange(ExactModel):
    default: int
    min: int
    max: int


class RecordingProofRanges(ExactModel):
    required_days: RecordingProofRange
    gap_min: RecordingProofRange
    check_hour: RecordingProofRange


class RecordingProofSettingsValues(ExactModel):
    required_days: int
    gap_min: int
    check_hour: int
    enabled: bool
    excluded: list[str]
    targets: dict[str, int]
    cert_auto: bool  # RECORDING-CERT-2650: the monthly certificate is issued by itself on the 1st
    cert_site_name: str  # RECORDING-CERT-2650: the site name on the certificate ('' = the map's site names)


class RecordingProofSettingsCamera(ExactModel):
    id: str
    name: str
    recorder_id: str


class RecordingProofSettings(ExactModel):
    """RECORDING-PROOF-2640: the switch, the required days, the gap threshold, the check hour, excluded cameras and per-camera targets."""
    values: RecordingProofSettingsValues
    ranges: RecordingProofRanges
    cameras: list[RecordingProofSettingsCamera]
    source: str


class RecordingProofMonthCamera(ExactModel):
    id: str
    name: str
    days_checked: int
    days_ok: int
    days_gap: int
    days_unknown: int
    recorded_s: int
    gap_s: int
    gaps: int
    longest_gap_s: int
    days_kept_min: Num | None
    days_kept_last: Num | None
    target_days: int
    below_days: int
    events_days: int  # PROOF-FIX-2641: nights with only the events check (gaps within the day were not checked)
    filling_days: int


class RecordingProofMonthTotals(ExactModel):
    cameras: int
    days: int
    gaps: int
    gap_s: int
    below: int
    unknown_days: int
    clean: bool
    events_days: int
    filling: int
    hidden: int  # REPORTS-SCOPE-2660: cameras a deny takes away from this reader; every other total is over the cameras listed


class RecordingProofMonth(ExactModel):
    """RECORDING-PROOF-2640: the month of the certificate - per camera its recorded hours, gaps and days kept against the target."""
    month: str
    timezone: str
    first_day: str
    last_day: str
    required_days: int
    gap_min: int
    cameras: list[RecordingProofMonthCamera]
    totals: RecordingProofMonthTotals

