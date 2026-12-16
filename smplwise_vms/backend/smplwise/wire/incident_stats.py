"""Response models of routers/incident_stats.py (ALARM-STATS-2670: the statistics of the live incidents)."""
from __future__ import annotations

from pydantic import Field

from . import ExactModel, Num

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (none)
UNMODELLED: frozenset[str] = frozenset()


class StatsPeriod(ExactModel):
    """The local days asked for, in the installation's zone."""
    from_: str = Field(alias="from")
    to: str
    zone: str
    days: Num
    generated_at: str


class StatsWindow(ExactModel):
    from_: str = Field(alias="from")
    to: str


class StatsData(ExactModel):
    """Since when there are incidents and classes, how much of the period was recorded (full | part | none), when the module was off in it,
    and whether an alarm opens an incident by itself (off: only incidents somebody opened are here)."""
    incidents_from: str | None
    classified_from: str | None
    measured: str
    off: list[StatsWindow]
    auto_open: bool
    retention_days: Num


class StatsRule(ExactModel):
    """When a detector is worth a look: at least `min` false alarms or faults, and at least `share` percent of its rated alarms."""
    min: Num
    share: Num


class StatsCounts(ExactModel):
    """`rated` = real + false_alarm + technical_fault; `false_share` percent of them, null when none was rated. `seen_s` / `close_s` are
    medians in seconds over `seen_n` / `close_n` incidents, null when none was measured; `unseen` = opened by the system, no response yet."""
    incidents: Num
    open: Num
    real: Num
    false_alarm: Num
    test: Num
    technical_fault: Num
    unclassified: Num
    rated: Num
    false_share: Num | None
    seen_s: Num | None
    seen_n: Num
    unseen: Num
    close_s: Num | None
    close_n: Num
    last_at: str | None


class StatsAdvice(ExactModel):
    """look (the detectors, the worst first) | fine | not_enough (too few rated alarms to say anything)."""
    state: str
    detectors: list[str]


class StatsDetector(ExactModel):
    """kind: sensor | camera | panel (the alarm panel: its zone was not kept)."""
    key: str
    kind: str
    name: str
    removed: bool
    place: str | None
    look: bool
    reason: str | None
    counts: StatsCounts


class StatsArea(ExactModel):
    """floor_id null = incidents without a place on the map."""
    floor_id: str | None
    name: str | None
    counts: StatsCounts


class StatsSpan(ExactModel):
    """One row of the table over time; counts null = nothing was recorded then (never a zero)."""
    from_: str = Field(alias="from")
    to: str
    measured: str
    counts: StatsCounts | None


class StatsHandler(ExactModel):
    user_id: str
    name: str
    active: bool
    first: Num
    first_s: Num | None
    assigned: Num
    closed: Num
    close_s: Num | None


class StatsAreaOption(ExactModel):
    id: str
    name: str
    level: Num


class StatsOptions(ExactModel):
    areas: list[StatsAreaOption]


class IncidentStats(ExactModel):
    """The statistics of one period; `handlers` null = the reader does not manage people (then no person is named anywhere in the answer)."""
    period: StatsPeriod
    area: str | None
    data: StatsData
    rule: StatsRule
    totals: StatsCounts | None
    no_detector: Num
    advice: StatsAdvice
    detectors: list[StatsDetector]
    areas: list[StatsArea]
    spans: list[StatsSpan]
    handlers: list[StatsHandler] | None
    options: StatsOptions
