/**
 * TENANTS-PAGE-2690: the page's decisions, without the DOM (tests/unit-resident-2690.spec.ts runs them in Node): what a pasted code is,
 * whether a typed number is worth sending, how a refusal is worded, which screen opens first, which language speaks.
 */
import type { BuildingFace, Failure, Me } from './api';
import { isLang, type Key, type Lang } from './text';

/** Digits only, Arabic-Indic and Persian digits read as 0-9, at most `max` (a pasted WhatsApp message gives its code). */
export function digitsOf(raw: string, max = 6): string {
  let out = '';
  for (const ch of raw) {
    const c = ch.charCodeAt(0);
    if (c >= 0x30 && c <= 0x39) out += ch;
    else if (c >= 0x660 && c <= 0x669) out += String(c - 0x660);
    else if (c >= 0x6f0 && c <= 0x6f9) out += String(c - 0x6f0);
    if (out.length >= max) break;
  }
  return out;
}

export function codeReady(value: string): boolean {
  return /^\d{6}$/.test(value);
}

/** The shape people type (spaces, dashes, dots, brackets, + or 00, a local leading 0). The gate normalises and decides. */
export function phoneLooksValid(raw: string): boolean {
  const s = raw.trim();
  if (!s || /[^0-9+\s().-]/.test(s)) return false;
  let d = s.replace(/[\s().-]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = `972${d.slice(1)}`;
  return /^[1-9]\d{7,14}$/.test(d);
}

export interface Worded { key: Key; vars?: Record<string, number> }

/** TENANTS-ANSWERS-A-2690 (owner Q57): the page stopped waiting (`timeout`), or the gate stopped waiting for the body (408). */
export const tooSlow = (f: Failure): boolean => f.code === 'timeout' || f.status === 408 || f.code === 'request_timeout';

/**
 * A refusal of the pairing in words. A decoy (a number on no card) is answered by the gate exactly like a wrong code, so the page words
 * both the same way - it cannot tell them apart and never tries (security design T1).
 */
export function pairRefusal(f: Failure): Worded {
  if (f.offline) return { key: 'noConnection' };
  if (tooSlow(f)) return { key: 'tooSlow' };
  if (f.status === 429) return { key: 'slowDown', vars: { min: Math.max(1, Math.ceil(f.retryAfter / 60)) } };
  if (f.code === 'code_invalid') return f.attemptsLeft && f.attemptsLeft > 0 ? { key: 'codeWrong', vars: { n: f.attemptsLeft } } : { key: 'codeEnded' };
  if (f.code === 'attempt_ended') return { key: 'codeEnded' };
  if (f.code === 'device_limit') return { key: 'deviceLimit', vars: { n: f.limit ?? 2 } };
  if (f.code === 'browser_off') return { key: 'browserOff' };
  if (f.status === 404 || f.code === 'no_link') return { key: 'linkDead' };
  if (f.status === 422) return { key: 'phoneInvalid' };
  return { key: 'tryLater' };
}

/** A refused write of the resident's own (consent, a phone, a card's answer) in words: the connection, the hourly limit, the server. */
export function writeRefusal(f: Failure): Worded {
  if (f.offline) return { key: 'noConnection' };
  if (tooSlow(f)) return { key: 'tooSlow' };
  if (f.status === 429) return { key: 'slowDown', vars: { min: Math.max(1, Math.ceil(f.retryAfter / 60)) } };
  if (f.status >= 500) return { key: 'tryLater' };
  return { key: 'failedAction' };
}

/**
 * How settings offers the WhatsApp consent (security review L3, owner decision: option a). The gate says in `/api/me`
 * `consent_editable` whether the resident may change it in the app (the building's setting is "ask after the first sign-in"):
 *  - `false`: no control, only "handled by the building management";
 *  - `true`, or an older gate without the field: a switch when every card has one answer, else ("not chosen yet", or different answers
 *    on several cards - the gate sends `answer: null` for both) two plain choices, never a switch drawn as off;
 *  - an older gate: "managed" only after its refusal said so (`managedByRefusal`, remembered until the page is reloaded).
 */
export function consentMode(me: Me, managedByOldGate: boolean): 'managed' | 'switch' | 'choose' {
  if (me.consent_editable === false) return 'managed';
  if (me.consent_editable === undefined && managedByOldGate) return 'managed';
  return me.consent.answer === null ? 'choose' : 'switch';
}

/**
 * Does this refusal of a consent change mean "the building records consent itself"? Only for an older gate (no `consent_editable`),
 * and only its 404: that gate answers so when the setting is not "after the first sign-in", but its 404 is the uniform one (a gate
 * switched off or a missing route look the same) - it has no answer of its own for this case. With the field, nothing is guessed.
 */
export function managedByRefusal(me: Me, f: Failure): boolean {
  return me.consent_editable === undefined && !f.offline && f.status === 404;
}

type Exchange = 'ok' | 'signedOut' | 'pending' | 'early' | 'offline' | 'down' | 'gone';

/** What the session exchange said about this device. */
export function exchangeOutcome(f: Failure | null): Exchange {
  if (!f) return 'ok';
  if (f.offline) return 'offline';
  if (f.status === 401 || f.status === 422) return 'signedOut';
  if (f.status === 403 && f.code === 'pending_approval') return 'pending';
  if (f.status === 403 && f.code === 'not_yet') return 'early';
  if (f.status === 404) return 'gone';
  return 'down';
}

type Boot = 'home' | 'first' | 'needLink' | 'approval' | 'savedOffline' | 'offline' | 'savedUpdating' | 'unavailable';

/** The first screen: the device decides (a paired phone needs no link); the link only opens the first screen of a new pairing. */
export function bootPlan(input: { exchange: Exchange; link: string | null; saved: boolean }): Boot {
  switch (input.exchange) {
    case 'ok':
      return 'home';
    case 'signedOut':
      return input.link ? 'first' : 'needLink';
    case 'pending':
      return 'approval';
    case 'offline':
      return input.saved ? 'savedOffline' : 'offline';
    case 'down':
      return input.saved ? 'savedUpdating' : 'unavailable';
    default:
      return 'unavailable';
  }
}

const asLang = (v: unknown): Lang | null => (v === 'he' || v === 'en' ? v : null);

/** The resident's own choice, else the language of their card, else the building's, else the phone's first he / en, else Hebrew.
 * TENANTS-RESIDENT-LANG-AR-RU-2750: Arabic and Russian come only from the resident's own choice on this device - a card, a building or a
 * phone set to them keeps the he / en rule (their packs wait for a native speaker's review; the owner's question 3 of the change note). */
export function chooseLang(saved: Lang | null, me: Me | null, face: BuildingFace | null, nav: readonly string[]): Lang {
  const fromNav = nav.map((l) => asLang(l.slice(0, 2).toLowerCase())).find((l) => l !== null) ?? null;
  return (isLang(saved) ? saved : null) ?? asLang(me?.cards[0]?.lang) ?? asLang(face?.lang) ?? fromNav ?? 'he';
}
