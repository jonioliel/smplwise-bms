"""Response models of routers/backup.py (RESPONSE-MODELS-E-2480, code review 07:F8 step 2)."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from . import ExactModel, Num

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset({'DELETE /backups/{name}', 'GET /backups/{name}/download'})
# JSON routes without a model yet: no test reaches a successful answer (or the answer is not one object); counted by the ratchet
# (scripts/wire_ratchet.py) until they are modelled
UNMODELLED: frozenset[str] = frozenset()


class BackupBackupsApiBackupSensitive(ExactModel):
    state: str
    counts: dict[str, Any] = None


class BackupBackupsApiBackup(ExactModel):
    name: str
    bytes: Num
    created_at: str
    kind: str
    note: str
    app_version: str | None
    schema_version: Num | None
    tables: dict[str, Num]
    files: Num
    valid: bool
    missing_files: Num
    without_files: bool
    missing_parts: list[str]
    not_included: list[str] | None  # BACKUP-NOT-INCLUDED-2820: services/backup_left_out.CODES; null = made before they were written in an archive
    sensitive: BackupBackupsApiBackupSensitive | None


class BackupBackupsApiFailed(ExactModel):
    at: str
    kind: str
    reason: str
    needed_bytes: Num | None
    free_bytes: Num | None
    without_files: bool


class BackupBackupsApiRestoreInterrupted(ExactModel):
    at: str
    archive: str
    safety: str | None
    reason: str
    undone: bool
    left: list[str]
    left_count: Num
    retry: bool


class BackupBackupsApi(ExactModel):
    backups: list[BackupBackupsApiBackup]
    policy: dict[str, Num]
    bytes: Num
    schema_version: Num
    max_upload_bytes: Num
    upload_chunk_bytes: Num
    free_bytes: Num | None
    failed: BackupBackupsApiFailed | None
    restore_interrupted: BackupBackupsApiRestoreInterrupted | None
    not_included: list[str]  # what is on this installation and a backup made now would leave out


class BackupCreateBackupSensitive(ExactModel):
    state: str
    counts: dict[str, Any]


class BackupCreateBackup(ExactModel):
    name: str
    bytes: Num
    created_at: str
    kind: str
    note: str
    app_version: str
    schema_version: Num
    tables: dict[str, Num]
    files: Num
    valid: bool
    missing_files: Num
    without_files: bool
    missing_parts: list[str]
    not_included: list[str] | None  # BACKUP-NOT-INCLUDED-2820: services/backup_left_out.CODES; null = made before they were written in an archive
    sensitive: BackupCreateBackupSensitive


class BackupDrillStatusLastArchive(ExactModel):
    name: str
    bytes: Num
    sha256: str
    kind: str
    created_at: str
    app_version: str
    schema_version: Num
    sensitive: str


class BackupDrillStatusLastSchema(ExactModel):
    archive: Num
    code: Num
    restored: Num


class BackupDrillStatusLastRestore(ExactModel):
    files: Num
    files_skipped: Num
    skipped_unsafe: dict[str, Any]
    kept_current: list[Any]
    roles_pruned: list[Any]
    backgrounds_rejected: list[Any]
    sensitive: str
    sensitive_checked: Any


class BackupDrillStatusLastSource(ExactModel):
    kind: str


class BackupDrillStatusLastCheck(ExactModel):
    name: str
    ok: bool
    severity: str
    detail: Any = None  # SEC-FIX-2520: a check's detail is an object of numbers, lists, strings or objects, or a message (a failed restore)


class BackupDrillStatusLastTimingsMs(ExactModel):
    archive_check: Num
    scratch_schema: Num
    restore: Num
    verify: Num
    live_copy_restore: Num = None  # CORE-01 (SEC-FIX-2520): the restore onto a copy of the live database
    total: Num


class BackupDrillStatusLast(ExactModel):
    result: str
    trigger: str
    started_at: str
    archive: BackupDrillStatusLastArchive
    schema_: BackupDrillStatusLastSchema = Field(alias='schema')
    tables: dict[str, Any]
    restore: BackupDrillStatusLastRestore
    error: Any
    source: BackupDrillStatusLastSource
    checks: list[BackupDrillStatusLastCheck]
    timings_ms: BackupDrillStatusLastTimingsMs
    finished_at: str


class BackupDrillStatusHistoryItem(ExactModel):
    result: str
    trigger: str
    started_at: str
    finished_at: str
    archive: str
    source: str
    target_id: Any
    total_ms: Num
    failed: list[Any]


class BackupDrillStatusSchedule(ExactModel):
    monthly: bool
    next_due_at: Any
    due_now: bool


class BackupDrillStatus(ExactModel):
    running: bool
    last: BackupDrillStatusLast | None
    last_offbox: Any
    history: list[BackupDrillStatusHistoryItem]
    schedule: BackupDrillStatusSchedule


class BackupDrillRun(ExactModel):
    started: bool
    archive: str | None
    target_id: Any


class BackupDrillScheduleSchedule(ExactModel):
    monthly: bool
    next_due_at: str | None  # SMALL-FINDINGS-2780: null while the monthly drill is off, and when it is due now
    due_now: bool


class BackupDrillSchedule(ExactModel):
    running: bool
    last: BackupDrillStatusLast | None  # SMALL-FINDINGS-2780: null until the first drill
    last_offbox: Any
    history: list[BackupDrillStatusHistoryItem]
    schedule: BackupDrillScheduleSchedule


class BackupBackupManifestEnergy(ExactModel):
    daily: Num
    history: bool
    measurements: bool = None
    hours: Num = None
    last_hour: Num = None
    error: bool = None
    lost_days: Num = None
    lost_hours: Num = None
    split_days: Num = None  # TURNOVER-HOUR-AND-CARD-2800: the days that are split between two customers, with their quarter hours; absent = none


class BackupBackupManifestSensitiveKdf(ExactModel):
    name: str
    ln: Num
    r: Num
    p: Num
    salt: str


class BackupBackupManifestSensitive(ExactModel):
    v: Num
    state: str
    id: str = None
    aead: str = None
    kdf: BackupBackupManifestSensitiveKdf = None
    nonce: str = None
    member: str = None
    counts: dict[str, Any]


class BackupBackupManifest(ExactModel):
    format: Num
    app_version: str
    schema_version: Num
    created_at: str
    kind: str
    note: str
    tables: dict[str, Num]
    files: Num
    missing_files: list[Any]
    not_included: list[str] = None  # absent in an archive that was made before it
    missing_files_count: Num = None  # since 2.83
    without_files: bool = None
    measured_from: list[str] = None  # BACKUP-HONEST-REST-2830: only after a "start from here"; the newest first
    access_rules: dict[str, Any] = None  # BACKUP-KEEPS-RULES-2850: services/backup_access_rules; absent before 2.83.1 and without the users
    sign_in_not_included: list[str] = None  # RESTORE-SIGNIN-NOTICE-2870: names of settings; absent before 2.87 and without the users
    energy: BackupBackupManifestEnergy
    water: BackupBackupManifestEnergy
    sensitive: BackupBackupManifestSensitive


class BackupBackup(ExactModel):
    name: str
    bytes: Num
    created_at: str
    kind: str
    note: str
    app_version: str | None
    schema_version: Num | None
    tables: dict[str, Num]
    files: Num
    valid: bool
    missing_files: Num
    without_files: bool
    missing_parts: list[str]
    not_included: list[str] | None  # BACKUP-NOT-INCLUDED-2820: services/backup_left_out.CODES; null = made before they were written in an archive
    sensitive: BackupCreateBackupSensitive | None
    manifest: BackupBackupManifest | None
    error: str = None


class BackupRestoreBackupDoorAutomations(ExactModel):
    disarmed: Num
    dropped: Num


class BackupRestoreBackupEnergy(ExactModel):
    daily: Num
    history: dict[str, Any]
    split_quarters: Num = None  # the quarter hours of those days that came with the daily totals; absent = the archive had none


class BackupRestoreBackupUpdateApplyEnabled(ExactModel):
    kept: bool
    archive: Any
    differed: bool


class BackupRestoreBackupCaptureLeaseSettings(ExactModel):
    kept: dict[str, str]
    dropped: dict[str, Any]


class BackupRestoreBackupSensitive(ExactModel):
    state: str
    restored: bool
    skipped: str | None
    plaintext_ignored: Num
    settings_kept_current: list[str]


class BackupRestoreBackupPasswords(ExactModel):
    restored: Num
    kept_current: Num
    need_reset: list[str]
    need_reset_count: Num
    legacy_plaintext: bool


class BackupRestoreBackupSafetyArchive(ExactModel):
    name: str
    bytes: Num
    created_at: str


class BackupRestoreBackupTenants(ExactModel):
    """TENANTS-PRIVACY-2690: phones whose pairing the restore ended; residents erased / purged again because the log says so; cards
    whose re-erasure failed (the next hourly retention pass tries them again). TENANTS-RESTORE-REPLAYS-REMOVAL-2730: `removed` -
    residents who left after the archive was made, removed again at the time they left."""
    phones_ended: Num
    erased: Num
    purged: Num
    removed: Num
    failed: Num


class BackupRestoreMailRecipients(ExactModel):
    """RESTORE-KEEPS-REMOVED-2810: addresses of the outgoing mail that left since the backup and stayed out, and those that wait for an approval."""
    left: int
    waiting: int


class BackupRestoreShiftPerson(ExactModel):
    team_id: str
    team_name: str
    name: str
    role: Literal["member", "manager", "backup"]


class BackupRestoreShiftTeam(ExactModel):
    id: str
    name: str


class BackupRestoreBackupShifts(ExactModel):
    """SHIFT-ROSTER-2820: the open teams after the restore. `unlinked`: people of a team who have no account here; they keep their place and their name until
    a manager puts somebody there. `uncovered`: teams without one active member - their alerts go to whoever receives them without a team. `left_out`: teams
    of a merge that were not added, because a team with that name is here."""
    teams: int
    unlinked: list[BackupRestoreShiftPerson]
    uncovered: list[BackupRestoreShiftTeam]
    left_out: list[str]


class BackupPaymentsLost(ExactModel):
    """BILL-RESTORE-COUNT-2830: payments and refunds of bills that a restore deletes. The sums are null to whoever may not see the bills."""
    payments: int
    amount: str | None
    refunds: int
    refunded: str | None


class BackupRestoreCheck(ExactModel):
    payments_lost: BackupPaymentsLost


class BackupRestoreBackup(ExactModel):
    name: str
    mode: str
    scope: str
    tables: dict[str, Num]
    files: Num
    files_skipped: Num
    skin_controls_swept: Num
    bakes_swept: Num
    skipped_unsafe: dict[str, Any]
    kept_current: list[str]
    not_included: list[str] | None  # BACKUP-NOT-INCLUDED-2820: what the archive says it does not have; null = it does not say
    roles_pruned: list[Any]
    door_automations: BackupRestoreBackupDoorAutomations
    energy: BackupRestoreBackupEnergy
    water: BackupRestoreBackupEnergy
    app_version: str | None
    created_at: str
    update_apply_enabled: BackupRestoreBackupUpdateApplyEnabled
    backgrounds_rejected: list[Any]
    capture_lease_settings: BackupRestoreBackupCaptureLeaseSettings
    dependents_dropped: dict[str, Num]  # CORE-01 (SEC-FIX-2520): rows outside the archive's tables whose parent did not come back
    customers_left_out: dict[str, Num]  # CUSTOMERS-2790: rows of a merge that say something else than today of a place, an account's days, a bill or who is on a customer's card, and the cards of erased residents
    mail_recipients: BackupRestoreMailRecipients
    sign_in_to_choose: list[str] | None  # RESTORE-SIGNIN-NOTICE-2870: settings about signing in that did not come and were never chosen here; null = the archive does not say
    held_admins: Num  # ARX-SYSTEM-ADMIN-2860: people and groups whose system administrator role waits for a decision
    shifts: BackupRestoreBackupShifts
    payments_lost: BackupPaymentsLost
    settings_invalid: list[str]  # CORE-04 (SEC-FIX-2520): archive settings a settings write would refuse - skipped, current value kept
    sensitive: BackupRestoreBackupSensitive
    passwords: BackupRestoreBackupPasswords | None
    safety_archive: BackupRestoreBackupSafetyArchive | None
    tenants: BackupRestoreBackupTenants
