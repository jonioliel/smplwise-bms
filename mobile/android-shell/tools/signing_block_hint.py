"""The "building inside the package" experiment of the residents' app (TENANTS-ANDROID-2690; CR-TENANTS-2690 10.3, test row
TENANTS-APP-SIDELOAD part 4).

Question: can a site put its own address and the building's link inside the residents' app package it serves, so that a resident
who installs the app from the page without tapping "open the app" afterwards still lands on the right building - without breaking
the package's signature?

Method (the one channel-tagging tools such as Walle and VasDolly use): an APK signed with scheme v2/v3 carries an "APK Signing
Block" between its zip entries and its central directory. The block is a list of (ID, value) pairs; the v2 and v3 signatures are
pairs in it, and they sign the zip entries, the central directory and the end-of-central-directory record - not the block itself.
A pair with an ID no verifier knows is ignored, so one more pair leaves every signature valid. The only change outside the block is
the central directory's offset in the end record, which the verifier replaces with the block's start before it checks anything.

The tool only builds a copy; it never touches a signed package in place and never signs anything.

    <venv-python> mobile/android-shell/tools/signing_block_hint.py IN.apk OUT.apk "https://site.example/home#<building link>"
    <build-tools>/apksigner verify --verbose --print-certs OUT.apk     # the check the experiment records

Finding recorded in docs/changes/TENANTS-ANDROID-2690.md: the signature survives, but every building then gets a different file -
a different SHA-256 - while the site's offer, the sidecar and the app's self-update all pin ONE hash per version; and the owner's
decision of 2026-12-15 is "no data inside the package". So the app does not depend on it.
"""
from __future__ import annotations

import struct
import sys
from pathlib import Path
from typing import NamedTuple

MAGIC = b"APK Sig Block 42"
EOCD_SIG = b"PK\x05\x06"
# An ID of our own, outside every ID Android or the build tools use (v2 0x7109871a, v3 0xf05368c0, v3.1 0x1b93ad61,
# padding 0x42726577, the build tools' dependency info 0x504b4453, source stamp 0x6dff800d / 0x2b09189e).
HINT_ID = 0x53574831  # "SWH1"
MAX_HINT = 512


class SigningBlock(NamedTuple):
    start: int  # offset of the block's first byte (its leading size field)
    pairs: list[tuple[int, bytes]]


def _eocd(data: bytes) -> int:
    """Offset of the end-of-central-directory record (the last one within the 64 KiB comment window)."""
    floor = max(0, len(data) - 22 - 0xFFFF)
    at = data.rfind(EOCD_SIG, floor)
    if at < 0 or at + 22 > len(data):
        raise ValueError("not a zip file: no end-of-central-directory record")
    return at


def central_directory(data: bytes) -> bytes:
    """The central directory's bytes (what scheme v2/v3 signs, and what the hint must leave unchanged)."""
    eocd = _eocd(data)
    size, offset = struct.unpack_from("<II", data, eocd + 12)
    if offset + size != eocd:
        raise ValueError("central directory does not end at the end record")
    return data[offset:eocd]


def signing_block(data: bytes) -> SigningBlock | None:
    """The APK Signing Block before the central directory, or None when the package has none (v1-only or a plain zip)."""
    eocd = _eocd(data)
    cd_offset = struct.unpack_from("<I", data, eocd + 16)[0]
    if cd_offset < 32 or data[cd_offset - 16:cd_offset] != MAGIC:
        return None
    size = struct.unpack_from("<Q", data, cd_offset - 24)[0]
    start = cd_offset - size - 8
    if size < 24 or start < 0 or struct.unpack_from("<Q", data, start)[0] != size:
        raise ValueError("malformed APK Signing Block")
    pairs: list[tuple[int, bytes]] = []
    at, end = start + 8, cd_offset - 24
    while at < end:
        if at + 12 > end:
            raise ValueError("malformed pair in the APK Signing Block")
        length = struct.unpack_from("<Q", data, at)[0]
        if length < 4 or at + 8 + length > end:
            raise ValueError("malformed pair in the APK Signing Block")
        pid = struct.unpack_from("<I", data, at + 8)[0]
        pairs.append((pid, bytes(data[at + 12:at + 8 + length])))
        at += 8 + length
    return SigningBlock(start=start, pairs=pairs)


def _block(pairs: list[tuple[int, bytes]]) -> bytes:
    body = b"".join(struct.pack("<QI", 4 + len(v), pid) + v for pid, v in pairs)
    size = len(body) + 8 + 16
    return struct.pack("<Q", size) + body + struct.pack("<Q", size) + MAGIC


def with_pair(data: bytes, pid: int, value: bytes) -> bytes:
    """A copy of the package with the pair [pid] set to [value] (replaced if present). Refuses a package without a signing block."""
    if len(value) > MAX_HINT:
        raise ValueError("value too long")
    found = signing_block(data)
    if found is None:
        raise ValueError("the package has no APK Signing Block (scheme v2/v3); nothing to carry the value")
    eocd = _eocd(data)
    cd_offset = struct.unpack_from("<I", data, eocd + 16)[0]
    pairs = [(k, v) for k, v in found.pairs if k != pid] + [(pid, value)]
    block = _block(pairs)
    end_record = bytearray(data[eocd:])
    struct.pack_into("<I", end_record, 16, found.start + len(block))
    return data[:found.start] + block + data[cd_offset:eocd] + bytes(end_record)


def read_pair(data: bytes, pid: int) -> bytes | None:
    found = signing_block(data)
    if found is None:
        return None
    return dict(found.pairs).get(pid)


def main(argv: list[str]) -> int:
    if len(argv) != 4:
        print(__doc__.strip().splitlines()[0])
        print("usage: signing_block_hint.py IN.apk OUT.apk VALUE", file=sys.stderr)
        return 2
    src, out, value = Path(argv[1]), Path(argv[2]), argv[3].encode("utf-8")
    data = src.read_bytes()
    hinted = with_pair(data, HINT_ID, value)
    out.write_bytes(hinted)
    block = signing_block(hinted)
    assert block is not None
    print(f"pairs: {[hex(k) for k, _ in block.pairs]}")
    print(f"size: {len(data)} -> {len(hinted)} bytes; the signed zip entries and central directory are unchanged")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
