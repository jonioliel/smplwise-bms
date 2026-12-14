"""A QR code matrix for a printed document (RECORDING-CERT-2650: the recording certificate's verification QR). Byte mode, error correction
level M, versions 1-40, the mask chosen by the standard's penalty rules (ISO/IEC 18004). Pure Python, no dependency: the backend had no QR
generator (the frontend's `qrcode-generator` draws the sticker and enrolment codes in the browser; a certificate is made on the server, also
by the monthly scheduler). The algorithm follows the well-known reference structure (function patterns, Reed-Solomon over GF(256) with the
0x11D polynomial, block interleaving, masking); tests/test_qr_code_2650.py compares the matrices with the frontend library's byte for byte.

`matrix(data)` -> rows of booleans (True = dark), without the quiet zone (the caller leaves four modules of white around it)."""
from __future__ import annotations

from collections import deque

# error correction level M: codewords per block and number of blocks, index = version (0 unused)
_ECC_PER_BLOCK_M = (-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
                    28, 28, 28, 28, 28, 28, 28, 28, 28)
_BLOCKS_M = (-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40,
             43, 45, 47, 49)
_FORMAT_BITS_M = 0  # the two format bits of level M
_N1, _N2, _N3, _N4 = 3, 3, 40, 10
MAX_VERSION = 40


class TooLong(ValueError):
    """The data does not fit a version-40 code at level M."""


def _raw_modules(ver: int) -> int:
    """Data modules of a version (everything but the function patterns and the format / version information)."""
    n = (16 * ver + 128) * ver + 64
    if ver >= 2:
        align = ver // 7 + 2
        n -= (25 * align - 10) * align - 55
        if ver >= 7:
            n -= 36
    return n


def data_codewords(ver: int) -> int:
    return _raw_modules(ver) // 8 - _ECC_PER_BLOCK_M[ver] * _BLOCKS_M[ver]


def version_for(length: int) -> int:
    """The smallest version that holds `length` bytes in byte mode at level M."""
    for ver in range(1, MAX_VERSION + 1):
        count_bits = 8 if ver <= 9 else 16
        if 4 + count_bits + 8 * length <= data_codewords(ver) * 8:
            return ver
    raise TooLong(length)


# ---------------------------------------------------------------- Reed-Solomon over GF(2^8), modulus 0x11D

def _gf_mul(x: int, y: int) -> int:
    z = 0
    for i in reversed(range(8)):
        z = (z << 1) ^ ((z >> 7) * 0x11D)
        z ^= ((y >> i) & 1) * x
    return z


def _rs_divisor(degree: int) -> list[int]:
    result = [0] * (degree - 1) + [1]
    root = 1
    for _ in range(degree):
        for j in range(degree):
            result[j] = _gf_mul(result[j], root)
            if j + 1 < degree:
                result[j] ^= result[j + 1]
        root = _gf_mul(root, 0x02)
    return result


def _rs_remainder(data: list[int], divisor: list[int]) -> list[int]:
    result = [0] * len(divisor)
    for b in data:
        factor = b ^ result.pop(0)
        result.append(0)
        for i, coef in enumerate(divisor):
            result[i] ^= _gf_mul(coef, factor)
    return result


# ---------------------------------------------------------------- the codewords

def _codewords(data: bytes, ver: int) -> list[int]:
    """Mode, count, data, terminator, padding, then the error correction per block, interleaved."""
    bits: list[int] = []

    def put(value: int, n: int) -> None:
        bits.extend((value >> i) & 1 for i in reversed(range(n)))

    put(0b0100, 4)
    put(len(data), 8 if ver <= 9 else 16)
    for b in data:
        put(b, 8)
    capacity = data_codewords(ver) * 8
    put(0, min(4, capacity - len(bits)))
    put(0, -len(bits) % 8)
    pad = 0xEC
    while len(bits) < capacity:
        put(pad, 8)
        pad ^= 0xEC ^ 0x11
    words = [int("".join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    blocks_n, ecc_len = _BLOCKS_M[ver], _ECC_PER_BLOCK_M[ver]
    raw = _raw_modules(ver) // 8
    short_n = blocks_n - raw % blocks_n
    short_len = raw // blocks_n
    divisor = _rs_divisor(ecc_len)
    blocks: list[list[int]] = []
    k = 0
    for i in range(blocks_n):
        part = words[k:k + short_len - ecc_len + (0 if i < short_n else 1)]
        k += len(part)
        ecc = _rs_remainder(part, divisor)
        if i < short_n:
            part.append(0)  # a placeholder that keeps the columns aligned; skipped below
        blocks.append(part + ecc)
    out: list[int] = []
    for i in range(len(blocks[0])):
        for j, blk in enumerate(blocks):
            if i != short_len - ecc_len or j >= short_n:
                out.append(blk[i])
    return out


# ---------------------------------------------------------------- the matrix

class _Grid:
    def __init__(self, ver: int) -> None:
        self.ver = ver
        self.size = ver * 4 + 17
        self.dark = [[False] * self.size for _ in range(self.size)]
        self.fixed = [[False] * self.size for _ in range(self.size)]

    def set_fn(self, x: int, y: int, dark: bool) -> None:
        self.dark[y][x] = dark
        self.fixed[y][x] = True

    def alignment_positions(self) -> list[int]:
        if self.ver == 1:
            return []
        n = self.ver // 7 + 2
        step = (self.ver * 8 + n * 3 + 5) // (n * 4 - 4) * 2
        return [6] + list(reversed([self.size - 7 - i * step for i in range(n - 1)]))

    def function_patterns(self) -> None:
        for i in range(self.size):
            self.set_fn(6, i, i % 2 == 0)
            self.set_fn(i, 6, i % 2 == 0)
        for cx, cy in ((3, 3), (self.size - 4, 3), (3, self.size - 4)):
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    x, y = cx + dx, cy + dy
                    if 0 <= x < self.size and 0 <= y < self.size:
                        self.set_fn(x, y, max(abs(dx), abs(dy)) not in (2, 4))
        pos = self.alignment_positions()
        last = len(pos) - 1
        for i, ax in enumerate(pos):
            for j, ay in enumerate(pos):
                if (i, j) in ((0, 0), (0, last), (last, 0)):
                    continue
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        self.set_fn(ax + dx, ay + dy, max(abs(dx), abs(dy)) != 1)
        self.format_bits(0)
        if self.ver >= 7:
            rem = self.ver
            for _ in range(12):
                rem = (rem << 1) ^ ((rem >> 11) * 0x1F25)
            bits = self.ver << 12 | rem
            for i in range(18):
                bit = bool((bits >> i) & 1)
                a, b = self.size - 11 + i % 3, i // 3
                self.set_fn(a, b, bit)
                self.set_fn(b, a, bit)

    def format_bits(self, mask: int) -> None:
        data = _FORMAT_BITS_M << 3 | mask
        rem = data
        for _ in range(10):
            rem = (rem << 1) ^ ((rem >> 9) * 0x537)
        bits = (data << 10 | rem) ^ 0x5412

        def bit(i: int) -> bool:
            return bool((bits >> i) & 1)

        for i in range(6):
            self.set_fn(8, i, bit(i))
        self.set_fn(8, 7, bit(6))
        self.set_fn(8, 8, bit(7))
        self.set_fn(7, 8, bit(8))
        for i in range(9, 15):
            self.set_fn(14 - i, 8, bit(i))
        for i in range(8):
            self.set_fn(self.size - 1 - i, 8, bit(i))
        for i in range(8, 15):
            self.set_fn(8, self.size - 15 + i, bit(i))
        self.set_fn(8, self.size - 8, True)  # the dark module

    def place(self, words: list[int]) -> None:
        i, total = 0, len(words) * 8
        right = self.size - 1
        while right >= 1:
            if right == 6:
                right = 5
            for vert in range(self.size):
                for j in range(2):
                    x = right - j
                    upward = ((right + 1) & 2) == 0
                    y = self.size - 1 - vert if upward else vert
                    if not self.fixed[y][x] and i < total:
                        self.dark[y][x] = bool((words[i >> 3] >> (7 - (i & 7))) & 1)
                        i += 1
            right -= 2

    def apply_mask(self, mask: int) -> None:
        for y in range(self.size):
            for x in range(self.size):
                if self.fixed[y][x]:
                    continue
                if mask == 0:
                    flip = (x + y) % 2 == 0
                elif mask == 1:
                    flip = y % 2 == 0
                elif mask == 2:
                    flip = x % 3 == 0
                elif mask == 3:
                    flip = (x + y) % 3 == 0
                elif mask == 4:
                    flip = (x // 3 + y // 2) % 2 == 0
                elif mask == 5:
                    flip = x * y % 2 + x * y % 3 == 0
                elif mask == 6:
                    flip = (x * y % 2 + x * y % 3) % 2 == 0
                else:
                    flip = ((x + y) % 2 + x * y % 3) % 2 == 0
                if flip:
                    self.dark[y][x] = not self.dark[y][x]

    # ---- the penalty of a masked matrix (the lowest wins)
    def _add_history(self, run: int, hist: deque[int]) -> None:
        if hist[0] == 0:
            run += self.size  # the light border before the first run
        hist.appendleft(run)

    @staticmethod
    def _count_finders(hist: deque[int]) -> int:
        n = hist[1]
        core = n > 0 and hist[2] == hist[4] == hist[5] == n and hist[3] == n * 3
        return int(core and hist[0] >= n * 4 and hist[6] >= n) + int(core and hist[6] >= n * 4 and hist[0] >= n)

    def _terminate(self, color: bool, run: int, hist: deque[int]) -> int:
        if color:
            self._add_history(run, hist)
            run = 0
        run += self.size
        self._add_history(run, hist)
        return self._count_finders(hist)

    def _line_penalty(self, cells: list[bool]) -> int:
        score = 0
        color, run = False, 0
        hist: deque[int] = deque([0] * 7, 7)
        for cell in cells:
            if cell == color:
                run += 1
                if run == 5:
                    score += _N1
                elif run > 5:
                    score += 1
            else:
                self._add_history(run, hist)
                if not color:
                    score += self._count_finders(hist) * _N3
                color, run = cell, 1
        return score + self._terminate(color, run, hist) * _N3

    def penalty(self) -> int:
        size, m = self.size, self.dark
        score = sum(self._line_penalty(m[y]) for y in range(size))
        score += sum(self._line_penalty([m[y][x] for y in range(size)]) for x in range(size))
        for y in range(size - 1):
            for x in range(size - 1):
                if m[y][x] == m[y][x + 1] == m[y + 1][x] == m[y + 1][x + 1]:
                    score += _N2
        dark = sum(sum(row) for row in m)
        total = size * size
        score += ((abs(dark * 20 - total * 10) + total - 1) // total - 1) * _N4
        return score


def matrix(data: bytes | str, *, mask: int | None = None, version: int | None = None) -> list[list[bool]]:
    """The QR code of `data` (a str is encoded as UTF-8): rows of booleans, True = dark, no quiet zone. `mask` / `version` force a choice
    (tests); by default the smallest version and the mask of the lowest penalty."""
    raw = data.encode("utf-8") if isinstance(data, str) else bytes(data)
    ver = version or version_for(len(raw))
    if version is not None and version_for(len(raw)) > version:
        raise TooLong(len(raw))
    words = _codewords(raw, ver)
    best: tuple[int, list[list[bool]]] | None = None
    for m in ([mask] if mask is not None else range(8)):
        g = _Grid(ver)
        g.function_patterns()
        g.place(words)
        g.apply_mask(m)
        g.format_bits(m)
        if mask is not None:
            return g.dark
        p = g.penalty()
        if best is None or p < best[0]:
            best = (p, g.dark)
    assert best is not None
    return best[1]
