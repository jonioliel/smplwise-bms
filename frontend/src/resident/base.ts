/**
 * TENANTS-PAGE-2690: where the page runs. The gate serves the page at `/<prefix>/` and at `/<prefix>/d` (the download address of row LINK)
 * and its routes under `/<prefix>/api/...` (services/tenants/gate_app.py). The prefix is a setting, so the page reads it from its own
 * address. The building link travels in the address fragment only (security design T15: never in a path or query, so in no server or
 * proxy log) and from there in the `x-gate-building` header.
 */
export interface Place {
  prefix: string;
  page: 'app' | 'd';
  link: string | null;
}

/** The gate's building link: 24 bytes, base64url without padding (gate_crypto.LINK_CHARS). */
export const LINK_RE = /^[A-Za-z0-9_-]{32}$/;
const PREFIX_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;

export function linkOf(hash: string): string | null {
  const value = hash.startsWith('#') ? hash.slice(1) : '';
  return LINK_RE.test(value) ? value : null;
}

/** `/<prefix>/` or `/<prefix>/d`; anything else is not an address the gate serves the page on. */
export function placeOf(pathname: string, hash: string): Place | null {
  const m = /^\/([^/]+)\/(d?)$/.exec(pathname);
  if (!m || !PREFIX_RE.test(m[1])) return null;
  return { prefix: m[1], page: m[2] === 'd' ? 'd' : 'app', link: linkOf(hash) };
}

export function apiBase(prefix: string): string {
  return `/${prefix}/api/`;
}
