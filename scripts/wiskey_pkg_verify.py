#!/usr/bin/env python3
"""WISKEY-PKG-2590: verify a WisKey package against the Arx package contract v1 (docs/wiskey/PACKAGE_CONTRACT_v1.md) - the SAME rules the
add-on applies (the code is shared: smplwise_vms/backend/smplwise/services/wiskey_package_verify.py, Python 3.12 stdlib + cryptography).

    py -3.12 scripts/wiskey_pkg_verify.py wiskey-ha-2.0.1-rc.12.zip --pubkey wiskey-2026-12.pub.pem
    py -3.12 scripts/wiskey_pkg_verify.py wiskey-ha-2.0.1-rc.12.zip --pubkey <raw base64 of the 32-byte key>
    py -3.12 scripts/wiskey_pkg_verify.py wiskey-ha-2.0.1-rc.12.zip            (the keys pinned in Arx)
    ... --site lab | customer                                                    (apply the channel rule of that site)

Prints one line per finding and, last, `OK` (exit 0) or `REFUSED` (exit 1). `--pubkey` is a file holding a PEM block or the raw base64
key, or the base64 text itself; it is used for the manifest's own key_id (WisKey's self-check before delivery). Never pass a PRIVATE key."""
from __future__ import annotations

import argparse
import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CORE = ROOT / "smplwise_vms" / "backend" / "smplwise" / "services" / "wiskey_package_verify.py"
PINNED = CORE.with_name("wiskey_package_keys.json")


def load_core():
    spec = importlib.util.spec_from_file_location("wiskey_package_verify", CORE)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.modules["wiskey_package_verify"] = mod
    spec.loader.exec_module(mod)
    return mod


def _pubkey_text(arg: str) -> str:
    p = Path(arg)
    try:
        if p.is_file():
            return p.read_text(encoding="ascii")
    except OSError:
        pass
    return arg


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Verify a WisKey package against the Arx package contract v1.")
    ap.add_argument("zip", help="the package file, wiskey-ha-<version>.zip")
    ap.add_argument("--pubkey", help="WisKey's ed25519 PUBLIC key: a PEM / base64 file, or the base64 text (default: the keys pinned in Arx)")
    ap.add_argument("--site", choices=("lab", "customer"), help="apply the channel rule of this kind of site (default: report the channel only)")
    args = ap.parse_args(argv)
    pv = load_core()
    zp = Path(args.zip)
    if args.pubkey:
        text = _pubkey_text(args.pubkey)
        if "PRIVATE KEY" in text:
            print("ERROR pubkey_is_private: --pubkey must be the PUBLIC key; never pass or share the private key")
            print("REFUSED")
            return 1
        try:
            key = pv.public_key_from_text(text)
        except (ValueError, TypeError, UnicodeError) as exc:
            print(f"ERROR pubkey_invalid: {exc.args[0] if exc.args else type(exc).__name__}")
            print("REFUSED")
            return 1
        probe = pv.verify(zp, keys={}, file_name=zp.name, site_is_lab=None, scan_secrets=False)
        kid = (probe.manifest or {}).get("key_id")
        keys = {kid: key} if isinstance(kid, str) else {}
        floors: dict[str, str] = {}
    else:
        keys = pv.load_pinned_keys(PINNED)
        floors = pv.load_key_floors(PINNED)  # SEC-2600-LOW: a pinned key's optional min_version, the same rule as the add-on
    site = None if args.site is None else args.site == "lab"
    r = pv.verify(zp, keys=keys, file_name=zp.name, site_is_lab=site, min_versions=floors)
    print(f"INFO  contract: {pv.CONTRACT}")
    print(f"INFO  file: {zp.name} ({r.zip_bytes} bytes) sha256 {r.zip_sha256 or '-'}")
    if r.manifest:
        m = r.manifest
        print(f"INFO  version: {m.get('version')} channel: {m.get('channel')} key_id: {m.get('key_id')} files: {r.file_count} "
              f"({r.total_bytes} bytes uncompressed)")
    for f in r.findings:
        print(f.line())
    print("OK" if r.ok else "REFUSED")
    return 0 if r.ok else 1


if __name__ == "__main__":
    sys.exit(main())
