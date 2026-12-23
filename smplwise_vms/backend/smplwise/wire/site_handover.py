"""Response models of routers/site_handover.py (SITE-HANDOVER-2640: the site handover report and the equipment register)."""
from __future__ import annotations

from pydantic import Field

from . import ExactModel, Num

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({"GET /reports/handover.pdf"})
# JSON routes without a model yet (none)
UNMODELLED: frozenset[str] = frozenset()

HandoverSettings = dict[str, bool | int | str]


class HandoverCounts(ExactModel):
    recorders: Num
    cameras: Num
    online: Num
    offline: Num
    unknown: Num
    disabled: Num
    stations: Num


class HandoverReadiness(ExactModel):
    score: Num
    level: str
    level_text: str
    advice_score: Num
    advice_met: bool
    handover_done: bool


class HandoverRegisterCounts(ExactModel):
    devices: Num
    recorded: Num
    warranty_soon: Num


class HandoverLastReport(ExactModel):
    """The last PDF handed out (REPORTS-ACCESS-2660): when, which copy and in which language; never who made it."""
    at: str
    copy_: str = Field(alias="copy")  # "copy" is a pydantic name
    lang: str


class HandoverSummary(ExactModel):
    """The screen's header: what the PDF will hold, who may do what, the settings, and the last report on record."""
    site_name: str
    copies: list[str]
    counts: HandoverCounts
    readiness: HandoverReadiness
    issues: Num
    equipment: HandoverRegisterCounts
    settings: HandoverSettings
    can_generate: bool
    can_configure: bool
    last_report: HandoverLastReport | None
    partial: bool = False  # CAMERA-DENY-REPORTS-2780: the register, the issues and the document leave something out for this reader (absent: nothing)


class HandoverSettingsAnswer(ExactModel):
    settings: HandoverSettings
    changed: list[str] = []


class RegisterDevice(ExactModel):
    kind: str
    device_id: str
    name: str
    model: str | None
    firmware: str | None
    installed_on: str | None
    warranty_until: str | None
    supplier_note: str | None
    updated_at: str | None
    warranty_days_left: Num | None
    # the serial fields only for a caller who may edit the register (owner decision 2026-12-12, CR-024 section 7.4): `serial` is the
    # one in use - typed wins over the device's; `serial_source` "typed" | "device" | null
    serial: str | None = None
    serial_source: str | None = None
    typed_serial: str | None = None
    device_serial: str | None = None
    device_serial_at: str | None = None


class RegisterList(ExactModel):
    """The equipment register: every known device and what was recorded for it (the serial fields only for a caller who may edit)."""
    devices: list[RegisterDevice]
    today: str
    warranty_notice_days: Num
    can_edit: bool


class RegisterSaved(ExactModel):
    device: RegisterDevice
    changed: list[str]
