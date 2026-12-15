/**
 * EVIDENCE-LINK-2680: the pure parts of the evidence page (`#e.<token>`) - no DOM, no network; unit-tested in
 * tests/unit-public-evidence-2680.spec.ts. What an answer means, the access code as typed, the only file names a download may carry, and
 * an incremental SHA-256: the page hashes every part as it arrives, so a large file is never read twice and nothing is uploaded to check it.
 */

/** What an answer of the evidence routes means for the page. 404 is always the uniform "unavailable" (unknown, expired, withdrawn, off). */
export type Outcome = 'ok' | 'unavailable' | 'session' | 'wrong' | 'blocked' | 'used' | 'usedUp' | 'spent' | 'invalid' | 'rateLimited' | 'busy' | 'offline' | 'error';

export function outcomeOf(status: number, code: string | null = null): Outcome {
  if (status === 200) return 'ok';
  if (status === 0) return 'offline';
  if (status === 404) return 'unavailable';
  if (status === 403) return code === 'evidence_code_wrong' ? 'wrong' : code === 'evidence_session' ? 'session' : 'error';
  if (status === 409) {
    if (code === 'evidence_code_blocked') return 'blocked';
    if (code === 'evidence_code_used') return 'used';
    if (code === 'evidence_downloads_used') return 'usedUp';
    if (code === 'evidence_transfer_spent') return 'spent';
    return 'error';
  }
  if (status === 422) return 'invalid';
  if (status === 429) return code === 'busy' ? 'busy' : 'rateLimited';
  return 'error';
}

/** The access code as typed: spaces and dashes dropped (a code read aloud in two halves), Arabic-Indic and Persian digits made ASCII.
 * Exactly eight digits, else null - then nothing is sent (the server never counts a malformed code, but the page saves the trip). */
export function cleanCode(raw: string): string | null {
  const ascii = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  const s = ascii.replace(/[\s\-  ]/g, '');
  return /^\d{8}$/.test(s) ? s : null;
}

/** The name the recipient states: one line, at most 80 characters, at least 2. */
export function cleanName(raw: string): string | null {
  const s = raw.replace(/\s+/g, ' ').trim();
  return s.length >= 2 && s.length <= 80 ? s : null;
}

const SAFE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,90}\.(zip|mp4|jpg|txt|bin)$/;
const FALLBACK: Record<string, string> = { package: 'evidence.zip', clip: 'clip.mp4', snapshot: 'picture.jpg', notes: 'notes.txt' };

/** The only file names the page gives a download: the server's own `[A-Za-z0-9._-]` name with a known extension, else a fixed one. */
export function safeName(name: unknown, kind: unknown): string {
  return typeof name === 'string' && SAFE.test(name) && !name.includes('..') ? name : FALLBACK[String(kind)] ?? 'file.bin';
}

/** A size in the units people read. */
export function sizeText(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** A SHA-256 value from the server: 64 lowercase hex characters, else null (a value the page cannot compare is never shown as "matches"). */
export function hexOrNull(v: unknown): string | null {
  return typeof v === 'string' && /^[0-9a-f]{64}$/.test(v) ? v : null;
}

/** One page of a list (1-based, clamped). */
export function pageOf<T>(all: readonly T[], page: number, size: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(all.length / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { rows: all.slice((p - 1) * size, p * size), page: p, pages };
}

// ---------------------------------------------------------------- SHA-256 (FIPS 180-4), incremental

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export class Sha256 {
  private h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  private block = new Uint8Array(64);
  private fill = 0;
  private bytes = 0;
  private w = new Uint32Array(64);
  private done = false;

  update(data: Uint8Array): this {
    if (this.done) throw new Error('sha256: finished');
    let i = 0;
    this.bytes += data.length;
    if (this.fill) {
      const take = Math.min(64 - this.fill, data.length);
      this.block.set(data.subarray(0, take), this.fill);
      this.fill += take;
      i = take;
      if (this.fill === 64) {
        this.compress(this.block, 0);
        this.fill = 0;
      }
    }
    for (; i + 64 <= data.length; i += 64) this.compress(data, i);
    if (i < data.length) {
      this.block.set(data.subarray(i), 0);
      this.fill = data.length - i;
    }
    return this;
  }

  hex(): string {
    if (!this.done) {
      const bits = this.bytes * 8;
      const pad = new Uint8Array((this.fill < 56 ? 56 : 120) - this.fill + 8);
      pad[0] = 0x80;
      const hi = Math.floor(bits / 0x100000000);
      const lo = bits >>> 0;
      const n = pad.length;
      pad[n - 8] = hi >>> 24; pad[n - 7] = (hi >>> 16) & 0xff; pad[n - 6] = (hi >>> 8) & 0xff; pad[n - 5] = hi & 0xff;
      pad[n - 4] = lo >>> 24; pad[n - 3] = (lo >>> 16) & 0xff; pad[n - 2] = (lo >>> 8) & 0xff; pad[n - 1] = lo & 0xff;
      const keep = this.bytes;
      this.update(pad);
      this.bytes = keep;
      this.done = true;
    }
    return Array.from(this.h, (x) => x.toString(16).padStart(8, '0')).join('');
  }

  private compress(d: Uint8Array, o: number): void {
    const w = this.w;
    for (let t = 0; t < 16; t++) w[t] = (d[o + 4 * t] << 24) | (d[o + 4 * t + 1] << 16) | (d[o + 4 * t + 2] << 8) | d[o + 4 * t + 3];
    for (let t = 16; t < 64; t++) {
      const a = w[t - 15];
      const b = w[t - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, e0, e, f, g, hh] = this.h;
    for (let t = 0; t < 64; t++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[t] + w[t]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (e0 + t1) | 0; e0 = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    const h = this.h;
    h[0] += a; h[1] += b; h[2] += c; h[3] += e0; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
}

/** SHA-256 of a whole buffer (tests; small inputs). */
export const sha256Hex = (data: Uint8Array): string => new Sha256().update(data).hex();
