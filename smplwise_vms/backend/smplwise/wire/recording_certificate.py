"""Response models of routers/recording_certificate.py (RECORDING-CERT-2650): the signed monthly recording certificate. The model of one
certificate is the stored document (services/recording_certificate.build_model) key for key."""
from __future__ import annotations

from pydantic import Field

from . import ExactModel, Num

# routes without a JSON body (the certificate is a PDF)
NO_JSON: frozenset[str] = frozenset({"GET /recording-proof/certificates/{cert_id}/pdf", "GET /recording-proof/certificate.pdf"})
# JSON routes without a model yet (counted by scripts/wire_ratchet.py)
UNMODELLED: frozenset[str] = frozenset()


class RecordingCertificateListTotals(ExactModel):
    cameras: int
    camera_days: int
    ok_days: int
    ok_pct: str
    gaps: int
    gap_s: int
    below_days: int
    unknown_days: int
    not_checked_days: int
    clean: bool
    result: str  # PROOF-FIX-2641: clean | partial (nothing wrong, but some days were only partly checked) | problem
    weaker_days: int  # PROOF-FIX-2641: camera-days marked W - the target was kept, gaps within the day were not checked
    events_days: int | None  # PROOF-FIX-2641: camera-days with only the events check (null: some, not counted by the version that issued it)


class RecordingCertificateEntry(ExactModel):
    """One issued certificate in the history: month, period, how and when it was issued, the verification code, whether it passed the
    integrity check (`problem`: why not) and, only then, the signed totals."""
    id: str
    month: str
    first_day: str
    last_day: str
    complete: bool
    trigger: str
    issued_at: str
    issued_by: str | None
    code: str
    kid: str
    newest: bool
    valid: bool
    problem: str | None
    totals: RecordingCertificateListTotals | None


class RecordingCertificateAuto(ExactModel):
    on: bool
    month: str
    at: str


class RecordingCertificates(ExactModel):
    """RECORDING-CERT-2650: the issued certificates (newest month first), the months with checked nights, the next automatic one."""
    certificates: list[RecordingCertificateEntry]
    months: list[str]
    can_issue: bool
    enabled: bool
    timezone: str
    auto: RecordingCertificateAuto


class RecordingCertificateInstaller(ExactModel):
    name: str
    contact: str


class RecordingCertificateRules(ExactModel):
    required_days: int
    gap_min: int
    check_hour: int
    slack_days: Num
    enabled: bool


class RecordingCertificateTotals(ExactModel):
    cameras: int
    recorders: int
    camera_days: int
    checked_days: int
    ok_days: int
    ok_pct: str
    gaps: int
    gap_s: int
    gap_days: int
    below_days: int
    target_met_days: int
    unknown_days: int
    not_checked_days: int
    cameras_all_ok: int
    cameras_with_gaps: int
    cameras_below: int
    cameras_left: int
    clean: bool
    target_min: int
    target_max: int
    events_days: int | None = None  # PROOF-FIX-2641; absent in a certificate issued before 2.64.1
    filling_days: int | None = None
    weaker_days: int | None = None


class RecordingCertificateRecorder(ExactModel):
    id: str
    name: str
    cameras: int
    camera_days: int
    ok_days: int
    gaps: int
    gap_s: int
    below_days: int
    not_checked_days: int
    unknown_days: int
    ok_pct: str
    weaker_days: int | None = None  # PROOF-FIX-2641; absent in a certificate issued before 2.64.1


class RecordingCertificateGap(ExactModel):
    day: str
    start: str
    end: str
    s: int
    whole_day: bool
    start_local: str
    end_local: str


class RecordingCertificateCamera(ExactModel):
    id: str
    name: str
    recorder_id: str
    recorder: str
    status: str
    excluded_now: bool
    left: bool
    in_service_from: str
    in_service_to: str
    expect: str
    days_in_service: int
    days_checked: int
    days_ok: int
    days_no_gap: int
    days_gap: int
    days_target_met: int
    days_below: int
    days_unknown: int
    days_not_checked: int
    recorded_s: int
    gap_s: int
    gaps_count: int
    gaps_capped: bool
    longest_gap_s: int
    gaps: list[RecordingCertificateGap]
    gaps_more: int
    target_days: int
    days_kept_last: Num | None
    days_kept_min: Num | None
    oldest_at: str | None
    oldest_local: str | None
    oldest_checked_day: str | None
    ok_pct: str
    marks: str
    days_events: int | None = None  # PROOF-FIX-2641: nights with only the events check; absent in a certificate issued before 2.64.1
    days_filling: int | None = None
    days_weaker: int | None = None


class RecordingCertificateModel(ExactModel):
    schema_: str = Field(alias="schema")  # "schema" is a pydantic name
    id: str
    trigger: str
    month: str
    zone: str
    first_day: str
    last_day: str
    days: int
    complete: bool
    issued_at: str
    site: str
    installer: RecordingCertificateInstaller | None
    rules: RecordingCertificateRules
    totals: RecordingCertificateTotals
    recorders: list[RecordingCertificateRecorder]
    cameras: list[RecordingCertificateCamera]
    excluded: list[str]
    left: list[str]


class RecordingCertificateSignature(ExactModel):
    valid: bool
    known: bool
    retired: bool | None


class RecordingCertificateFile(ExactModel):
    lang: str
    sha256: str
    bytes: int
    created_at: str


class RecordingCertificateDetail(RecordingCertificateEntry):
    """RECORDING-CERT-2650: one certificate - and, only when it passes the integrity check, the stored document, its QR text and the files
    handed out; its signature against this installation's keys."""
    model: RecordingCertificateModel | None
    qr: str | None
    public_key: str | None
    signature: RecordingCertificateSignature
    files: list[RecordingCertificateFile]


class RecordingCertificateVerifyKey(ExactModel):
    kid: str | None
    known: bool
    retired: bool | None


class RecordingCertificateNewer(ExactModel):
    id: str
    issued_at: str
    code: str


class RecordingCertificateVerifyFile(ExactModel):
    sha256: str
    bytes: int
    lang: str | None


class RecordingCertificateVerify(ExactModel):
    """RECORDING-CERT-2650: a verification - by code, by the QR text or by the PDF file - and its answer in plain states."""
    how: str
    found: bool
    valid: bool
    reason: str | None
    key: RecordingCertificateVerifyKey | None
    certificate: RecordingCertificateEntry | None
    site: str
    newer: RecordingCertificateNewer | None
    file: RecordingCertificateVerifyFile | None
    statement: dict[str, str] | None
