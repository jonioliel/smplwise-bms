/**
 * TENANTS-LINK-2690: the pure rules of the app-link screens (tenants-invite.ts) - unit-tested in Node
 * (tests/unit-tenants-link-2690.spec.ts). No DOM, no Lit, no network.
 *
 *  - the audience body of a preview / send (one card, or a building with some floors or units);
 *  - the preview read for the screen: the three groups (gets / again / cannot, with the reasons in a fixed order) and what stops a send;
 *  - the release line (version, size, SHA-256 shortened for the eye - the full value stays selectable) and the QR path of the link.
 */
import qrcode from 'qrcode-generator';
import { BYTE_UNITS_EN, BYTE_UNITS_HE, formatByteSize } from '../format/bytes';
import type { UnitWords } from '../i18n/unit-name';

export type AudienceScope = 'building' | 'floor' | 'unit';

interface AudienceChoice {
  scope: AudienceScope;
  buildingId: string;
  floorId?: string;
  unitId?: string;
  again: boolean;
}

/** The body of POST tenants/link/send/preview (and, with `plan`, of the send). A missing floor / unit falls back to the building. */
export function audienceBody(a: AudienceChoice): Record<string, unknown> {
  const body: Record<string, unknown> = { building_id: a.buildingId, again: a.again };
  if (a.scope === 'floor' && a.floorId) body.floor_ids = [a.floorId];
  if (a.scope === 'unit' && a.unitId) body.unit_ids = [a.unitId];
  return body;
}

export function cardBody(cardId: string): Record<string, unknown> {
  return { card_id: cardId, again: true };
}

type NotReachedReason = 'no_phone' | 'no_consent' | 'marketing_consent' | 'sent_recently' | 'sent_enough';
type SendBlocker = 'gate_off' | 'no_address' | 'no_channel' | 'no_page';
export const REASON_ORDER: readonly NotReachedReason[] = ['no_phone', 'no_consent', 'marketing_consent', 'sent_recently', 'sent_enough'];

export interface PreviewPerson { card_id: string; name: string; unit: string; unit_name?: UnitWords | null }
export interface PreviewLike {
  gets: PreviewPerson[];
  again: PreviewPerson[];
  cannot: { reason: NotReachedReason; n: number; people: PreviewPerson[] }[];
  paired: number;
  recipients: number;
  whatsapp: { count: number; mapped: boolean; minutes: number | null };
  blockers: SendBlocker[];
  plan: string;
}

interface PreviewRead {
  gets: number;
  again: number;
  cannot: number;
  paired: number;
  /** what is sent when the person presses "send" (gets + again when `again` was asked) */
  recipients: number;
  canSend: boolean;
  /** a second confirmation before the send: more than one person */
  confirm: boolean;
  reasons: { reason: NotReachedReason; n: number; people: PreviewPerson[] }[];
}

export function readPreview(p: PreviewLike): PreviewRead {
  const reasons = [...p.cannot].sort((a, b) => REASON_ORDER.indexOf(a.reason) - REASON_ORDER.indexOf(b.reason));
  const cannot = reasons.reduce((n, r) => n + r.n, 0);
  return {
    gets: p.gets.length,
    again: p.again.length,
    cannot,
    paired: p.paired,
    recipients: p.recipients,
    canSend: p.recipients > 0 && p.blockers.length === 0,
    confirm: p.recipients > 1,
    reasons,
  };
}

/** One page of a group's names (the dialog never scrolls: long groups page inside it). */
export function pageOf<T>(items: readonly T[], page: number, per: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / Math.max(1, per)));
  const p = Math.min(Math.max(1, page), pages);
  return { items: items.slice((p - 1) * per, p * per), page: p, pages };
}

/** The card key's state: what the key offers for this card. */
type CardInviteState = 'send' | 'again' | 'paired' | 'no_phone';

export function cardInviteState(card: { phone_masked?: string | null; app: { state: string; link_sent_at: string | null } }, hasPhone: boolean): CardInviteState {
  if (card.app.state === 'paired') return 'paired';
  if (!hasPhone) return 'no_phone';
  return card.app.link_sent_at ? 'again' : 'send';
}

export function formatBytes(n: number, lang: 'he' | 'en' = 'he'): string {
  // RELEASE-2690-TRAIN: the shared formatter (CR-FORMAT-2440) with this screen's choices - one decimal of MB, never "0 KB"
  return formatByteSize(n, { units: lang === 'he' ? BYTE_UNITS_HE : BYTE_UNITS_EN, minKb: 1 });
}

/** The SHA-256 in groups of eight for reading aloud or comparing by eye. */
export function shaGroups(sha: string): string {
  return (sha.match(/.{1,8}/g) ?? []).join(' ');
}

/** A QR code of `text` as one SVG path (no data: URL, no inline style - the strict CSP stays untouched), like the maintenance stickers. */
export function qrPath(text: string): { d: string; size: number } {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 4;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  return { d, size: n + quiet * 2 };
}

/** The site's address for the printed sheet, under the QR code (`https://site`): a resident can see that the code leads to this site
 * (a sticker over the code would lead elsewhere). Never the path or the link. */
export function siteOf(url: string | null): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.host : '';
  } catch {
    return '';
  }
}

/** The link value inside a page address (`https://site/<prefix>/d#<link>`): only for checks - never shown on its own. */
export function linkInUrl(url: string | null): string | null {
  if (!url) return null;
  const i = url.indexOf('#');
  return i >= 0 ? url.slice(i + 1) : null;
}

// ------------------------------------------------------------------------------------------------ TENANTS-LOBBY-QR-2750: the lobby poster

/** The poster line of the link screen (the backend's `TenantLinkView.poster`). */
interface PosterStateLike { code: string; since: string | null; last_made_at: string | null; stale: boolean }
type PosterNoticeKind = 'none' | 'current' | 'stale';

/** What the poster line says: the live poster code (`current`), or that posters with another code may still hang - the link was
 * replaced after them, so they open nothing now, until a manager marks the posters replaced (`stale`); `none` before the building has a
 * link. */
export function posterNotice(p: PosterStateLike | null | undefined): { kind: PosterNoticeKind; code: string; lastMade: string | null } {
  if (!p || !p.code) return { kind: 'none', code: '', lastMade: null };
  return { kind: p.stale ? 'stale' : 'current', code: p.code, lastMade: p.last_made_at };
}

/** TENANTS-LOBBY-POSTER-WARNING-2750 (review L1-3, owner answer 2a): a poster made on the screen (the print view or the PDF) moves the
 * line's date only - the warning stays until a manager marks the posters replaced (the server's rule; a cancelled print view counts too). */
export function posterAfterMade<T extends PosterStateLike>(p: T, at: string): T {
  return { ...p, last_made_at: at };
}

/** The PDF's file name: ASCII, the poster code only - never the building's name. */
export function posterPdfName(code: string): string {
  return /^[A-Z]{3}-[A-Z]{3}$/.test(code) ? `lobby-poster-${code}.pdf` : 'lobby-poster.pdf';
}

/** One language of the poster (the backend's `TenantPosterTexts`). */
interface PosterTextsLike { title: string; lead: string; how: string; steps: string[]; note: string; foot: string; privacy: string }
/** The lobby poster (the backend's `TenantLobbyPoster`): the print view draws it, the PDF route renders the same model. */
export interface PosterLike {
  building: { id: string; name: string };
  url: string;
  site: string;
  code: string;
  since: string | null;
  made_at: string;
  day: string;
  privacy_notice_url: string;
  he: PosterTextsLike;
  en: PosterTextsLike;
}
interface PosterBlock extends PosterTextsLike { lang: 'he' | 'en'; dir: 'rtl' | 'ltr' }

/** The poster's two language blocks in print order: Hebrew (right to left) first, then English. `privacy` is the label only while a
 * privacy notice address is set ('' otherwise). The link is never in a block: it travels in the QR code only. */
export function posterBlocks(p: PosterLike): PosterBlock[] {
  const notice = Boolean(p.privacy_notice_url);
  return (['he', 'en'] as const).map((lang) => ({ ...p[lang], steps: [...p[lang].steps], privacy: notice ? p[lang].privacy : '', lang, dir: lang === 'he' ? 'rtl' : 'ltr' }));
}
