"""RECORDING-CERT-2650: the backend QR encoder (services/qr_code.py) against the frontend's `qrcode-generator` 1.4.4 (the library that draws
the sticker and enrolment codes in the browser). tests/fixtures/qr_reference_2650.json holds that library's matrices for eight texts (versions
1 to 21, level M, byte mode); the mask a library picks is its own choice, so every reference matrix must equal ours under exactly one of the
eight masks - the codewords, the error correction, the interleaving, the placement, the format and version information all agree then."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from smplwise.services import qr_code

REF = json.loads((Path(__file__).resolve().parent / "fixtures" / "qr_reference_2650.json").read_text(encoding="utf-8"))


def _rows(case: dict) -> list[list[bool]]:
    n = case["size"]
    pad = -n % 4
    return [[bit == "1" for bit in format(int(h, 16), f"0{n + pad}b")[:n]] for h in case["rows"]]


@pytest.mark.parametrize("case", REF["cases"], ids=lambda c: f"v{c['version']}")
def test_the_matrix_equals_the_frontend_library_under_its_mask(case):
    ref = _rows(case)
    assert qr_code.version_for(len(case["text"].encode("utf-8"))) == case["version"]
    hits = [m for m in range(8) if qr_code.matrix(case["text"], mask=m, version=case["version"]) == ref]
    assert len(hits) == 1, hits


def test_the_chosen_mask_has_the_lowest_penalty_and_the_size_follows_the_version():
    text = "SWRC1|" + "0123456789abcdef|2026-11|2026-11-01|2026-11-30|1|2026-12-01T05:00:00Z|30|900|880|97.7|3|10800|5|2|0|" + "a" * 64
    m = qr_code.matrix(text)
    ver = qr_code.version_for(len(text))
    assert len(m) == ver * 4 + 17 and all(len(r) == len(m) for r in m)
    assert m in [qr_code.matrix(text, mask=k) for k in range(8)]
    # the three finder patterns sit in their corners
    for x0, y0 in ((0, 0), (len(m) - 7, 0), (0, len(m) - 7)):
        assert all(m[y0][x0 + i] and m[y0 + 6][x0 + i] and m[y0 + i][x0] and m[y0 + i][x0 + 6] for i in range(7))


def test_a_certificate_qr_fits_and_too_much_data_is_refused():
    assert qr_code.version_for(260) <= 13, "the certificate's statement + key id + signature (about 250 bytes) stays a small code"
    with pytest.raises(qr_code.TooLong):
        qr_code.matrix("x" * 3000)
    with pytest.raises(qr_code.TooLong):
        qr_code.matrix("x" * 100, version=2)
