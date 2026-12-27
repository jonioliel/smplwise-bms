/**
 * REPORT-STICKER-2820: the decisions of the sticker's report page, without the DOM (tests/unit-report-sticker-2820.spec.ts). The contract is
 * docs/changes/REPORT-STICKER-2820.md sections 3-6; the server decides everything again.
 */
import type { Lang } from '../langs';
import type { ThemeMode } from '../theme';

/** Every problem the server's kinds name (services/tickets/report_stickers.py PROBLEMS). */
export const PROBLEM_KEYS = ['no_come', 'between', 'door', 'noise', 'light', 'other', 'no_open', 'no_close', 'slow', 'hit', 'flicker', 'broken', 'no_power', 'sparks',
  'leak', 'no_water', 'weak', 'full', 'smell', 'dirty', 'not_working', 'too_hot', 'too_cold', 'danger'] as const;
export type Problem = (typeof PROBLEM_KEYS)[number];
const KINDS = ['elevator', 'gate', 'light', 'power', 'water', 'waste', 'climate', 'other'] as const;
export type Kind = (typeof KINDS)[number];

export interface Card { organization: string; logo: string | null; theme: ThemeMode; name: string; place: string; kind: Kind; problems: Problem[]; emergency: string;
  /** STICKER-DANGER-ASK-2830: the problems after which the page asks whether a person is in danger now; the server chooses them, the page never does */ askDanger: Problem[] }

const CODE = /^[A-Za-z0-9_-]{32}$/;
export const DETAILS_MAX = 300;
export const PHOTO_MAX = 8 * 1024 * 1024;
/** A phone's picture is 3-12 MB; this size still shows a broken part and travels on a weak network. */
export const PHOTO_SIDE = 1600;

/** The code of a sticker's address: '' for a damaged one (the same screen as a dead code), null when the address is not a sticker's. */
export function stickerCode(hash: string): string | null {
  if (!hash.startsWith('#s.')) return null;
  const code = hash.slice(3);
  return CODE.test(code) ? code : '';
}

const has = <T extends string>(all: readonly T[], v: unknown): v is T => (all as readonly unknown[]).includes(v);

/** What `GET sticker` answered, or null when it is not a card. */
export function cardOf(data: unknown): Card | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (typeof d.name !== 'string' || !Array.isArray(d.problems)) return null;
  const problems = d.problems.filter((p): p is Problem => has(PROBLEM_KEYS, p));
  if (!problems.includes('other')) problems.push('other');
  return {
    organization: typeof d.organization === 'string' ? d.organization : '', logo: typeof d.logo === 'string' ? d.logo : null,
    theme: d.theme === 'dark' || d.theme === 'auto' ? d.theme : 'light', name: d.name, place: typeof d.place === 'string' ? d.place : '',
    kind: has(KINDS, d.kind) ? d.kind : 'other', problems, emergency: typeof d.emergency_phone === 'string' ? dialable(d.emergency_phone) : '',
    askDanger: Array.isArray(d.ask_danger) ? problems.filter((p) => (d.ask_danger as unknown[]).includes(p)) : [],
  };
}

/** What a live sticker still says when it refuses a call for its rate: enough for a person in danger. Null when the code was not looked at. */
export function helpOf(data: unknown): Pick<Card, 'kind' | 'emergency'> | null {
  const h = (data as { help?: { kind?: unknown; emergency_phone?: unknown } | null } | null)?.help;
  return h && has(KINDS, h.kind) ? { kind: h.kind, emergency: typeof h.emergency_phone === 'string' ? dialable(h.emergency_phone) : '' } : null;
}

/** A number as it may be dialled: digits, with a leading `+` or `*`. Anything else is '' (no button). */
export function dialable(raw: string): string {
  const n = raw.replace(/[\s\-()]/g, '');
  return /^[+*]?\d{3,15}$/.test(n) ? n : '';
}

export type Note = 'offline' | 'failed' | 'photoBig' | 'photoType' | 'phoneBad';
export type Outcome = { kind: 'off' } | { kind: 'many'; minutes: number } | { kind: 'note'; note: Note };

export const minutesOf = (seconds: number): number => Math.max(1, Math.ceil(seconds / 60));

/** What a refused call means for the page. `status` 0 = the call never got an answer. */
export function outcomeOf(status: number, data: unknown): Outcome {
  const d = (data && typeof data === 'object' ? data : {}) as { code?: unknown; retry_after_s?: unknown; fields?: unknown };
  const note = (n: Note): Outcome => ({ kind: 'note', note: n });
  if (status === 0) return note('offline');
  if (status === 404) return { kind: 'off' };
  if (status === 429) return { kind: 'many', minutes: minutesOf(typeof d.retry_after_s === 'number' ? d.retry_after_s : 0) };
  if (status === 413 || d.code === 'too_many_pixels') return note('photoBig');
  if (status === 415 || d.code === 'image_invalid') return note('photoType');
  if (status === 422 && Array.isArray(d.fields) && d.fields.some((f: { field?: unknown } | null) => f?.field === 'phone')) return note('phoneBad');
  return note('failed');
}

/** How long a report that got no answer waits before it is tried again, by the number of tries so far. */
export const retryInMs = (tries: number): number => Math.min(60_000, 10_000 * 2 ** tries);

/** '' = not answered. */
export type Danger = 'yes' | 'no' | '';
export interface Draft { problem: Problem | ''; danger: Danger; details: string; phone: string; photo: Blob | null; mode: 'join' | 'separate'; /** the report's id, kept until it is answered or changed */ crid: string | null }
export const EMPTY: Draft = { problem: '', danger: '', details: '', phone: '', photo: null, mode: 'join', crid: null };

/** A change to the report: a changed one is a new report, an unchanged one keeps its id - so pressing again never reports twice. */
export function edited(d: Draft, patch: Partial<Omit<Draft, 'crid'>>): Draft {
  const changed = (Object.keys(patch) as (keyof typeof patch)[]).some((k) => patch[k] !== d[k]);
  return changed ? { ...d, ...patch, crid: null } : d;
}

/** The server has the report: nothing of it stays on the phone - not the number, the words or the photo - only whether a message was promised.
 * A report that failed keeps everything (it never comes here), so the person can press again. */
export function received(d: Draft): { draft: Draft; promised: boolean } {
  return { draft: EMPTY, promised: d.phone.trim() !== '' };
}

/** `insisted`: the problems this person already said are "a different fault" than the reported one. Somebody in danger is never stopped by the
 * question: a person who closes the page there would have reported nothing. */
export function needsCheck(problem: Problem, insisted: ReadonlySet<string>, danger: Danger = ''): boolean {
  return problem !== 'other' && danger !== 'yes' && !insisted.has(problem);
}

export const asksDanger = (c: Pick<Card, 'askDanger'> | null, d: Pick<Draft, 'problem'>): boolean => !!d.problem && !!c?.askDanger.includes(d.problem);

/** The answer as it travels: null when it was not asked or not answered, and then the field is not sent at all (an empty one is refused). */
export const dangerSent = (c: Pick<Card, 'askDanger'> | null, d: Pick<Draft, 'problem' | 'danger'>): 'yes' | 'no' | null => (asksDanger(c, d) && d.danger ? d.danger : null);

/** Another problem is another question: the answer to the last one does not go with it. */
export function picked(d: Draft, problem: Problem, insisted: ReadonlySet<string>): Draft {
  return edited(d, { problem, mode: insisted.has(problem) ? 'separate' : 'join', danger: problem === d.problem ? d.danger : '' });
}

export function fitLongSide(w: number, h: number, side: number): { w: number; h: number } {
  const k = Math.min(1, side / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** May the file travel as the camera wrote it (this browser could not open it to make it smaller)? null = yes. */
export function photoOriginalOk(f: { type: string; size: number }): 'photoBig' | 'photoType' | null {
  if (f.type !== 'image/jpeg' && f.type !== 'image/png') return 'photoType';
  return f.size > PHOTO_MAX ? 'photoBig' : null;
}

const LOCALE: Record<Lang, string> = { he: 'he-IL', en: 'en-GB', ar: 'ar-u-nu-latn', ru: 'ru-RU' };

/** When the first report came, in the phone's own zone: the person stands at the building. */
export function whenOf(iso: string, nowMs: number, lang: Lang, timeZone?: string): { day: 'today' | 'yesterday' | 'date'; time: string; date: string } {
  const at = Date.parse(iso);
  const key = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
  const [, m, d] = key(at).split('-');
  const back = Math.round((Date.parse(key(nowMs)) - Date.parse(key(at))) / 86_400_000);
  return { day: back <= 0 ? 'today' : back === 1 ? 'yesterday' : 'date', date: `${d}.${m}`,
    time: new Intl.DateTimeFormat(LOCALE[lang], { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at) };
}
