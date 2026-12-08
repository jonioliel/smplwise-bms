#!/usr/bin/env python3
"""WISKEY-PKG-2590: build a deterministic SAMPLE WisKey package (contract v1, docs/wiskey/PACKAGE_CONTRACT_v1.md) from an integration
folder and an ed25519 private key - for Arx's own tests and as the reference for WisKey's builder (`tools/build_arx_package.py` in the
WisKey repository). The package code is shared with the verifier (smplwise_vms/backend/smplwise/services/wiskey_package_verify.py).

NEVER point it at WisKey's real code from inside this (public) repository, and never write its output into the repository: the output
folder must be outside the repository. Synthetic folders only.

    py -3.12 scripts/wiskey_pkg_build_example.py --new-key C:/tmp/test-key.pem          (a fresh TEST key; prints its public key)
    py -3.12 scripts/wiskey_pkg_build_example.py <folder with manifest.json> --key C:/tmp/test-key.pem --meta meta.json --out C:/tmp/out

`meta.json` holds the fields that are not derived from the folder: channel, git_sha, git_tag, built_at, ha_min, ha_tested, arx_min,
bridge_min, rollback_safe_to, migrations, changelog {he, en}, acceptance {suite, passed, failed, not_run, report_sha256}, key_id.
Two builds of the same folder + meta + key give the same bytes (same sha256). The tool verifies its own output and prints the
verifier's lines; the last line is OK or REFUSED."""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wiskey_pkg_verify import ROOT, load_core  # noqa: E402


def _inside(path: Path, root: Path) -> bool:
    path, root = path.resolve(), root.resolve()
    return path == root or root in path.parents


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Build a deterministic sample WisKey package (contract v1).")
    ap.add_argument("folder", nargs="?", help="the integration folder (holds manifest.json)")
    ap.add_argument("--key", help="ed25519 private key, PKCS#8 PEM without a password")
    ap.add_argument("--meta", help="JSON file with the non-derived manifest fields")
    ap.add_argument("--out", help="output folder (outside this repository)")
    ap.add_argument("--new-key", help="write a fresh TEST private key (PEM) to this path and print its public key, then stop")
    args = ap.parse_args(argv)
    pv = load_core()
    if args.new_key:
        dest = Path(args.new_key)
        if _inside(dest, ROOT):
            print("ERROR key_inside_repository: a key file never goes inside this repository")
            return 1
        key = Ed25519PrivateKey.generate()
        dest.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
        print(f"public_key (raw base64): {pv.public_key_b64(key.public_key())}")
        return 0
    if not (args.folder and args.key and args.meta and args.out):
        ap.error("folder, --key, --meta and --out are required (or --new-key)")
    out = Path(args.out)
    if _inside(out, ROOT):
        print("ERROR output_inside_repository: write the package outside this repository")
        return 1
    key = serialization.load_pem_private_key(Path(args.key).read_bytes(), password=None)
    if not isinstance(key, Ed25519PrivateKey):
        print("ERROR key_not_ed25519")
        return 1
    meta = json.loads(Path(args.meta).read_text(encoding="utf-8"))
    try:
        name, data = pv.build_package(Path(args.folder), meta, key)
    except (ValueError, KeyError, OSError) as exc:
        print(f"ERROR build_failed: {exc}")
        return 1
    out.mkdir(parents=True, exist_ok=True)
    target = out / name
    target.write_bytes(data)
    print(f"INFO  wrote {target.name} sha256 {hashlib.sha256(data).hexdigest()}")
    r = pv.verify(target, keys={meta["key_id"]: key.public_key()}, file_name=target.name, site_is_lab=None)
    for f in r.findings:
        print(f.line())
    print("OK" if r.ok else "REFUSED")
    return 0 if r.ok else 1


if __name__ == "__main__":
    sys.exit(main())
