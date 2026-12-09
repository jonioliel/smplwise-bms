"""Response models of routers/wiskey_package.py (WISKEY-PKG-2590): every route answers the same view."""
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
    backups: list[WiskeyPackageBackup]
    restart_needed: bool
    restart_since: str | None
    busy: bool
    last_result: WiskeyPackageResult | None
    keys_pinned: int
    limits: WiskeyPackageLimits

