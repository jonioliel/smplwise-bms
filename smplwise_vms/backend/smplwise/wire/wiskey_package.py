"""Response models of routers/wiskey_package.py (WISKEY-PKG-2590): every package route answers the same view; the updates-source routes
(WISKEY-FEED-2600, `/wiskey/package/feed...`) answer WiskeyPackageFeedView."""
from __future__ import annotations

from . import ExactModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()
# JSON routes without a model yet (counted by scripts/wire_ratchet.py): none
UNMODELLED: frozenset[str] = frozenset()


class WiskeyPackageInstalled(ExactModel):
    state: str  # not_mapped | absent | present | link | not_a_folder
    version: str | None
    integrity: str  # match | modified | replaced | unknown | not_installed
    changed: int
    from_package: bool
    installed_at: str | None
    rollback_safe_to: str | None


class WiskeyPackageAcceptance(ExactModel):
    suite: str
    passed: int
    failed: int
    not_run: int


class WiskeyPackagePackage(ExactModel):
    version: str
    channel: str
    built_at: str
    accepted_at: str | None
    source: str
    git_tag: str
    key_id: str
    zip_sha256: str
    size: int
    files: int
    ha_min: str
    arx_min: str
    bridge_min: str
    rollback_safe_to: str
    migrations: str
    changelog_he: str
    changelog_en: str
    acceptance: WiskeyPackageAcceptance
    installed: bool
    refused: str | None


class WiskeyPackageBundled(ExactModel):
    file: str
    ok: bool
    version: str | None
    codes: list[str]


class WiskeyPackageBundle(ExactModel):
    """WISKEY-BUNDLE-2631: the WisKey package included in this release (the add-on's bundle slot) against the installed one."""
    state: str  # none | included_newer | included_same | included_older | included_blocked | invalid
    file: str | None
    version: str | None
    channel: str | None
    installed_version: str | None
    codes: list[str]  # the closed finding codes of an invalid slot
    blocked: str | None  # included_blocked: ha_config_not_mapped | installed_not_a_folder | installed_version_unknown
    auto_install: bool  # wiskey.package.bundle.auto_install (default off)


class WiskeyPackageBackup(ExactModel):
    version: str | None
    at: str


class WiskeyPackageFinding(ExactModel):
    level: str
    code: str
    detail: str


class WiskeyPackageResult(ExactModel):
    action: str
    ok: bool
    code: str
    version: str | None
    at: str
    findings: list[WiskeyPackageFinding]
    zip_sha256: str | None = None
    from_version: str | None = None
    files: int | None = None
    restart_needed: bool | None = None


class WiskeyPackageLimits(ExactModel):
    max_zip_bytes: int
    max_files: int
    keep_packages: int
    keep_backups: int


class WiskeyPackageView(ExactModel):
    """WISKEY-PKG-2590: installed WisKey version and integrity, available packages, backups, restart notice (system administrator)."""
    lab_site: bool
    ha_config: str
    installed: WiskeyPackageInstalled
    packages: list[WiskeyPackagePackage]
    bundled: list[WiskeyPackageBundled]
    bundle: WiskeyPackageBundle
    backups: list[WiskeyPackageBackup]
    restart_needed: bool
    restart_since: str | None
    busy: bool
    last_result: WiskeyPackageResult | None
    keys_pinned: int
    limits: WiskeyPackageLimits



# ---------------------------------------------------------------- WISKEY-FEED-2600: the updates source


class WiskeyPackageFeedError(ExactModel):
    code: str
    at: str
    http_status: int | None


class WiskeyPackageFeedIndex(ExactModel):
    sequence: int
    generated_at: str
    expires_at: str


class WiskeyPackageFeedEntry(ExactModel):
    version: str
    channel: str
    size: int
    min_arx: str
    rollback_safe_to: str
    status: str  # installed | downloaded | conflict | older | wrong_channel | too_large | needs_newer_arx | rejected | available
    rejected_code: str | None


class WiskeyPackageFeedLimits(ExactModel):
    interval_max_h: int
    interval_default_h: int
    max_zip_bytes: int


class WiskeyPackageFeedOneClick(ExactModel):
    """WISKEY-ONECLICK-2630: the one state of the simple panel (services/wiskey_feed.one_click_view)."""
    state: str  # working | needs_source | needs_key | no_target | restart_needed | not_installed | update_available | up_to_date | not_checked | problem
    action: str | None  # install | update
    installed_version: str | None
    target_version: str | None
    restart_needed: bool
    problem_code: str | None


class WiskeyPackageFeedView(ExactModel):
    """WISKEY-FEED-2600: the WisKey updates source - settings (the license only as set + last 4), state, last / next check, the index."""
    state: str  # running | not_configured | off | never | ok | error
    url: str | None
    url_default: bool
    one_click: WiskeyPackageFeedOneClick
    license_set: bool
    license_unreadable: bool
    license_last4: str | None
    channel: str
    channel_effective: str
    lab_site: bool
    interval_h: int
    auto_download: bool
    auto_install: bool
    running: bool
    last_check_at: str | None
    last_ok_at: str | None
    next_check_at: str | None
    last_code: str | None
    last_http_status: int | None
    last_error: WiskeyPackageFeedError | None
    index: WiskeyPackageFeedIndex | None
    entries: list[WiskeyPackageFeedEntry]
    limits: WiskeyPackageFeedLimits
