#!/usr/bin/env python3
"""WISKEY-BUNDLE-2631: the lead's tool for the WisKey package included in the add-on (the bundle slot smplwise_vms/wiskey_bundled/).

Owner decision 11.12: WisKey's SIGNED stable package ships inside the public add-on, so installing Arx brings WisKey with it (installing
stays one explicit click in Settings > Security > WisKey). The slot holds NOTICE.txt and nothing else, or NOTICE.txt plus exactly one
`wiskey-ha-<version>.zip` (byte-exact as WisKey delivered it) and `CHECKSUMS.sha256` (its one line).

    py -3.12 scripts/wiskey_bundle.py place C:\\cloude\\wiskey-releases\\2.1.0            (a delivery folder holding one package)
    py -3.12 scripts/wiskey_bundle.py place <path>\\wiskey-ha-2.1.0.zip --sha256 <hex>    (the sha256 of the INBOX line)
    py -3.12 scripts/wiskey_bundle.py place ... --replace                                  (put a newer package in place of the old one)
    py -3.12 scripts/wiskey_bundle.py check                                                (the slot as the release check sees it)
    py -3.12 scripts/wiskey_bundle.py clear                                                (back to the notice only)

`place` checks, in this order, and refuses on the first failure (nothing in the slot changes):
  1. the delivered sha256: `--sha256`, or the delivery's checksum file (CHECKSUMS.sha256, SHA256SUMS or *.sha256 next to the zip,
     the line naming the zip) - both when both exist, and they must agree;
  2. the package with the SAME verifier as the add-on (smplwise_vms/backend/smplwise/services/wiskey_package_verify.py) and ONLY the
     keys pinned in this repository (wiskey_package_keys.json, with their version floors) - there is no option for another key;
  3. channel `stable` (a lab build is refused) and a customer site's rules;
  4. the slot rules on a staged copy of the slot (scan_bundle_slot), then the files are moved in.
It never signs, re-signs, rebuilds or edits a package, and never reads or writes a key. Prints one line per finding and, last, `OK` (exit
0) or `REFUSED` (exit 1). After `place` / `clear`: review and commit smplwise_vms/wiskey_bundled/ (a reviewed commit, as every release).
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CORE = ROOT / "smplwise_vms" / "backend" / "smplwise" / "services" / "wiskey_package_verify.py"
PINNED = CORE.with_name("wiskey_package_keys.json")  # the ONLY keys this tool accepts (a test points it at its own file)
SLOT = ROOT / "smplwise_vms" / "wiskey_bundled"
CONFIG = ROOT / "smplwise_vms" / "config.yaml"
_ZIP = re.compile(r"^wiskey-ha-[0-9A-Za-z.+-]{1,64}\.zip$")
_HEX64 = re.compile(r"^[0-9A-Fa-f]{64}$")
CHECKSUM_NAMES = ("CHECKSUMS.sha256", "SHA256SUMS")


def load_core():
    spec = importlib.util.spec_from_file_location("wiskey_package_verify", CORE)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.modules["wiskey_package_verify"] = mod
    spec.loader.exec_module(mod)
    return mod


def _repo_version() -> str | None:
    try:
        m = re.search(r'^version:\s*"?([0-9][^"\s]*)"?\s*$', CONFIG.read_text(encoding="utf-8"), re.M)
    except OSError:
        return None
    return m.group(1) if m else None


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def _find_zip(source: Path) -> tuple[Path | None, str | None]:
    if source.is_file():
        return (source, None) if _ZIP.match(source.name) else (None, f"not a package file name (wiskey-ha-<version>.zip): {source.name}")
    if source.is_dir():
        zips = sorted(p for p in source.iterdir() if p.is_file() and _ZIP.match(p.name))
        if len(zips) != 1:
            return None, f"the delivery folder must hold exactly one wiskey-ha-<version>.zip ({len(zips)} found)"
        return zips[0], None
    return None, f"not found: {source}"


def _delivered_sha256(pv, zp: Path) -> tuple[str | None, str | None]:
    """The sha256 the delivery's checksum file gives for the zip (None, None when there is no checksum file)."""
    files = [zp.parent / n for n in CHECKSUM_NAMES if (zp.parent / n).is_file()]
    files += sorted(p for p in zp.parent.glob("*.sha256") if p.is_file() and p.name not in CHECKSUM_NAMES)
    found: set[str] = set()
    for f in files:
        try:
            raw = f.read_bytes()[: 1024 * 1024]
        except OSError:
            continue
        rows = pv.parse_checksums(raw, strict=False)
        if rows is None:
            continue
        for name, digest in rows.items():
            if name.replace("\\", "/").rsplit("/", 1)[-1].lstrip("*") == zp.name:
                found.add(digest)
    if len(found) > 1:
        return None, "the delivery's checksum files disagree about the zip"
    return (found.pop() if found else None), None


def _judge(pv, keys, floors, version: str | None):
    def judge(path: Path, name: str):
        r = pv.verify(path, keys=keys, file_name=name, site_is_lab=False, min_versions=floors)
        arx_min = (r.manifest or {}).get("arx_min")
        if r.manifest is not None and version and pv.semver_compare(version, arx_min) == -1:
            r.info("arx_min_above_this_repository", f"needs Arx {arx_min}; this repository is {version} (the release check refuses it "
                   "until the release version reaches it)")
        return r
    return judge


def _print_scan(scan) -> None:
    for f in scan.findings:
        print(f.line())
    if scan.result is not None:
        r = scan.result
        print(f"INFO  file: {scan.file} ({r.zip_bytes} bytes) sha256 {r.zip_sha256 or '-'}")
        if r.manifest:
            m = r.manifest
            print(f"INFO  version: {m.get('version')} channel: {m.get('channel')} key_id: {m.get('key_id')} files: {r.file_count}")
        for f in r.findings:
            print(f.line())


def cmd_check(slot: Path) -> int:
    pv = load_core()
    keys, floors = pv.load_pinned_keys(PINNED), pv.load_key_floors(PINNED)
    if not (slot / pv.BUNDLE_NOTICE).is_file():
        print(f"ERROR bundle_notice_missing: {pv.BUNDLE_NOTICE}")
        print("REFUSED")
        return 1
    scan = pv.scan_bundle_slot(slot, verify_package=_judge(pv, keys, floors, _repo_version()))
    _print_scan(scan)
    print(f"INFO  slot: {scan.state}" + (f" (WisKey {scan.version})" if scan.version else ""))
    print("OK" if scan.state in ("none", "package") else "REFUSED")
    return 0 if scan.state in ("none", "package") else 1


def cmd_clear(slot: Path) -> int:
    pv = load_core()
    removed = []
    for p in sorted(slot.iterdir()) if slot.is_dir() else []:
        if p.name == pv.BUNDLE_NOTICE:
            continue
        if p.is_file() and not p.is_symlink() and (p.name == pv.BUNDLE_CHECKSUMS or _ZIP.match(p.name)):
            p.unlink()
            removed.append(p.name)
        else:
            print(f"ERROR bundle_unexpected_entry: {p.name} (left in place; remove it by hand)")
            print("REFUSED")
            return 1
    print(f"INFO  removed: {', '.join(removed) if removed else 'nothing'}")
    print("OK")
    return 0


def cmd_place(source: Path, slot: Path, sha256: str | None, replace: bool, dry_run: bool) -> int:
    pv = load_core()

    def refuse(code: str, detail: str = "") -> int:
        print(f"ERROR {code}" + (f": {detail}" if detail else ""))
        print("REFUSED")
        return 1

    if not (slot / pv.BUNDLE_NOTICE).is_file():
        return refuse("bundle_notice_missing", f"{slot / pv.BUNDLE_NOTICE}")
    zp, why = _find_zip(source)
    if zp is None:
        return refuse("source_invalid", why or "")
    if sha256 is not None and not _HEX64.match(sha256):
        return refuse("sha256_invalid", "64 hex characters expected")
    delivered, why = _delivered_sha256(pv, zp)
    if why:
        return refuse("checksums_conflict", why)
    if sha256 is None and delivered is None:
        return refuse("checksums_missing", "no checksum file names the zip; give --sha256 from the delivery's INBOX line")
    want = {d.lower() for d in (sha256, delivered) if d}
    if len(want) > 1:
        return refuse("checksums_conflict", "--sha256 and the delivery's checksum file disagree")
    actual = _sha256(zp)
    if actual != next(iter(want)):
        return refuse("checksum_mismatch", f"{zp.name} is not the delivered file")
    print(f"INFO  delivered sha256 matches: {actual}")
    keys, floors = pv.load_pinned_keys(PINNED), pv.load_key_floors(PINNED)
    if not keys:
        return refuse("no_pinned_key", "nothing is pinned in wiskey_package_keys.json")
    judge = _judge(pv, keys, floors, _repo_version())
    r = judge(zp, zp.name)
    for f in r.findings:
        print(f.line())
    if r.manifest is not None and r.manifest.get("channel") != "stable":
        return refuse("lab_channel_refused", f"channel {r.manifest.get('channel')}: only a stable package is included in a release")
    if not r.ok or r.manifest is None:
        return refuse("package_refused", "the package does not verify against the pinned key")
    current = [p for p in slot.iterdir() if p.name != pv.BUNDLE_NOTICE]
    foreign = sorted(p.name for p in current if p.is_symlink() or not p.is_file() or not (p.name == pv.BUNDLE_CHECKSUMS or _ZIP.match(p.name)))
    if foreign:
        return refuse("bundle_unexpected_entry", f"{', '.join(foreign)} (not touched; remove by hand)")
    same = (slot / zp.name).is_file() and _sha256(slot / zp.name) == actual
    if current and not same and not replace:
        return refuse("slot_not_empty", f"the slot holds {', '.join(sorted(p.name for p in current))}; use --replace to put this package in its place")
    with tempfile.TemporaryDirectory(prefix="wiskey-bundle-") as tmp:
        stage = Path(tmp) / "slot"
        stage.mkdir()
        shutil.copyfile(slot / pv.BUNDLE_NOTICE, stage / pv.BUNDLE_NOTICE)
        shutil.copyfile(zp, stage / zp.name)
        (stage / pv.BUNDLE_CHECKSUMS).write_bytes(f"{actual}  {zp.name}\n".encode("ascii"))
        scan = pv.scan_bundle_slot(stage, verify_package=judge)
        if scan.state != "package":
            _print_scan(scan)
            return refuse("slot_refused", ", ".join(scan.codes))
        if _sha256(stage / zp.name) != actual:
            return refuse("copy_mismatch", "the staged copy differs from the delivered file")
        if dry_run:
            print(f"INFO  dry run: WisKey {r.version} would be placed in {slot}")
            print("OK")
            return 0
        for p in current:  # only package files and the checksum line (checked above)
            p.unlink()
        for name in (zp.name, pv.BUNDLE_CHECKSUMS):
            tmp_dest = slot / f".{name}.partial"
            shutil.copyfile(stage / name, tmp_dest)
            os.replace(tmp_dest, slot / name)
    final = pv.scan_bundle_slot(slot, verify_package=judge)
    if final.state != "package":
        _print_scan(final)
        return refuse("slot_refused", ", ".join(final.codes))
    print(f"INFO  placed: {zp.name} (WisKey {r.version}, stable, key {r.manifest.get('key_id')}, sha256 {actual})")
    print("INFO  next: review and commit smplwise_vms/wiskey_bundled/ (the release check verifies it again)")
    print("OK")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Place, check or clear the WisKey package included in the Arx add-on.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("place", help="verify a delivered signed stable package and put it into the slot")
    p.add_argument("source", help="the delivered wiskey-ha-<version>.zip, or its delivery folder")
    p.add_argument("--sha256", help="the zip's sha256 as WisKey delivered it (the INBOX line), when no checksum file names it")
    p.add_argument("--replace", action="store_true", help="replace the package the slot holds now")
    p.add_argument("--dry-run", action="store_true", help="check everything, change nothing")
    p.add_argument("--slot", default=str(SLOT), help=argparse.SUPPRESS)
    c = sub.add_parser("check", help="the slot as the add-on and the release check see it")
    c.add_argument("--slot", default=str(SLOT), help=argparse.SUPPRESS)
    x = sub.add_parser("clear", help="remove the package and its checksum line (the notice stays)")
    x.add_argument("--slot", default=str(SLOT), help=argparse.SUPPRESS)
    args = ap.parse_args(argv)
    slot = Path(args.slot)
    if args.cmd == "check":
        return cmd_check(slot)
    if args.cmd == "clear":
        return cmd_clear(slot)
    return cmd_place(Path(args.source), slot, args.sha256, args.replace, args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
