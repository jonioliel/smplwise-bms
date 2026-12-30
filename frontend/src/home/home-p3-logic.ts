// HOME-V3-P3-2432: the pure logic of the home interface's phase 3 (mockup v3, round 27: music and screens, announcements, the electricity
// bill, water, the house systems, the home map). No DOM, no network; unit-tested in tests/unit-home-v3-p3-logic.spec.ts.
// Family words only: no platform, product or protocol names, no internal terms.
import { uiLocale } from '../i18n/locale';
import { oneOr } from '../i18n/core';
import { tr } from '../i18n/msg/home';
import type * as Wire from '../api/generated/wire-consumption';

/** The six categories phase 3 adds (services/home_interface.MODULES_P3; an administrator can hide each per person). */
export const P3_MODULES = ['media', 'announce', 'bills', 'water', 'systems', 'map'] as const;
export type HomeModuleP3 = (typeof P3_MODULES)[number];
export const P3_MODULE_LABEL: Record<HomeModuleP3, string> = {
  media: tr('מוזיקה ומסכים'), announce: tr('כריזה בבית'), bills: tr('חשבון חשמל'), water: tr('מים'), systems: tr('מערכות הבית'), map: tr('מפת הבית'),
};
/** The screens phase 3 adds below #/home (the announcement is a sheet, not a screen). */
export const P3_SCREENS = ['media', 'bills', 'water', 'systems', 'map'] as const;
export type P3Screen = (typeof P3_SCREENS)[number];
export const isP3Screen = (name: string): name is P3Screen => (P3_SCREENS as readonly string[]).includes(name);

export const plural = (n: number, one: string, many: string): string => oneOr(n, one, many);

// ---------------------------------------------------------------- music and screens

type MediaLook = 'tv' | 'music';
/** A screen (and a receiver, which drives one) reads as a television; everything else as music. */
export const mediaLook = (kind: string): MediaLook => (kind === 'screen' ? 'tv' : 'music');

/** The playing line of a device, in plain words: the title (with the artist), the channel, or what the screen shows. */
export function nowLine(now: { title?: string | null; artist?: string | null; channel?: string | null; label?: string | null } | null | undefined): { title: string; by: string } {
  if (!now) return { title: '', by: '' };
  const title = (now.title || now.channel || now.label || '').trim();
  const by = (now.artist || (now.title && now.label && now.label !== now.title ? now.label : '') || '').trim();
  return { title, by };
}

/** Progress 0..1 of what plays, or null when it has no length (a station, a channel). */
export function progressOf(now: { position_s?: number | null; duration_s?: number | null } | null | undefined): number | null {
  const p = now?.position_s;
  const d = now?.duration_s;
  if (p == null || !d || d <= 0) return null;
  return Math.max(0, Math.min(1, p / d));
}

// ---------------------------------------------------------------- the electricity bill

/** Days into the period and its length (inclusive dates, ISO yyyy-mm-dd), and the straight-line estimate at its end. */
export function billForecast(soFar: number | null, from: string | null | undefined, to: string | null | undefined, today: Date = new Date()): { day: number; of: number; forecast: number | null } | null {
  if (!from || !to) return null;
  const a = Date.parse(from + 'T00:00:00Z');
  const b = Date.parse(to + 'T00:00:00Z');
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  const of = Math.round((b - a) / 86_400_000) + 1;
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const day = Math.max(1, Math.min(of, Math.round((t - a) / 86_400_000) + 1));
  const forecast = soFar != null && Number.isFinite(soFar) && day >= 3 ? (soFar / day) * of : null; // under three days the estimate says nothing
  return { day, of, forecast };
}

export const money = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** "1,234" - whole shekels, Latin digits (the product's number rule). */
export const ils = (n: number): string => Math.round(n).toLocaleString('en-US');

/** HOME-V3-AUDITFIX-2437 (audit item 17): a reading for people - thousands separated, at most one decimal ("12,480.5", "98,000"). */
const NUM1 = new Intl.NumberFormat(uiLocale(), { maximumFractionDigits: 1 });
export const num1 = (n: number): string => NUM1.format(n);
/** ELEC-ONE-PLACE-2790: the use of electricity. A building is written whole, as the pages of electricity write it; a home keeps one decimal. */
export const kwhText = (n: number): string => num1(n >= 100 ? Math.round(n) : n);

/** Today against a usual day in words; past 999 % a percentage says nothing, so "הרבה יותר" (audit item 17). `d` = whole percent. */
export function diffWords(d: number, than: string): { pct: string | null; words: string } {
  if (d > 999) return { pct: null, words: tr('הרבה יותר {than}', { than }) };
  return { pct: `${num1(Math.abs(d))}%`, words: `${d < 0 ? tr('פחות') : tr('יותר')} ${than}` };
}

/** The difference between the estimate and the last bill, in words. */
export function vsLast(forecast: number | null, last: number | null): string {
  if (forecast == null || last == null) return '';
  const d = forecast - last;
  if (Math.abs(d) < Math.max(10, last * 0.03)) return tr('כמו בחשבון הקודם');
  return tr('{v1} ₪ {v2} מהחשבון הקודם', { v1: ils(Math.abs(d)), v2: d > 0 ? tr('יותר') : tr('פחות') }).replace(' ₪', '\u00a0₪');
}

export const BILL_STATE: Record<string, [string, string]> = {
  draft: [tr('בהכנה'), 'neutral'], issued: [tr('לתשלום'), 'warn'], sent: [tr('לתשלום'), 'warn'], paid: [tr('שולם'), 'ok'], void: [tr('בוטל'), 'neutral'],
};

/** The words and the tone of a bill in the list, with the day to pay by. A bill that corrects a paid one is not to pay by a day (BILL-PAID-DIFFERENCE-2820). */
export function billWords(b: Pick<Wire.EnergyBillSummary, 'state' | 'due_date' | 'after_payment'>): [string, string] {
  if (b.after_payment) return [tr('תוקן אחרי תשלום'), 'neutral'];
  const [text, tone] = BILL_STATE[b.state] ?? ['', 'neutral'];
  return [b.due_date && tone === 'warn' ? text + tr(' עד {day}', { day: dayName(b.due_date) }) : text, tone];
}

const HE_MONTH = new Intl.DateTimeFormat(uiLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** BILL-YEAR-2870 (owner answer 40b): "28.12.2026" - a day of a bill always with its year. */
const dayName = (day: string): string => `${+day.slice(8, 10)}.${+day.slice(5, 7)}.${day.slice(0, 4)}`;
/** "אוקטובר 2026" for a period that is one calendar month, else "1.9.2026 - 15.9.2026". */
export function periodName(from: string, to: string): string {
  const a = new Date(from + 'T00:00:00Z');
  const b = new Date(to + 'T00:00:00Z');
  const next = new Date(b.getTime() + 86_400_000); // the day after its last one: the first of a month, when the month is all in it
  const month = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  if (month && a.getUTCDate() === 1 && next.getUTCDate() === 1) return HE_MONTH.format(a);
  return `${dayName(from)} - ${dayName(to)}`;
}

/** CR-RESPONSE-MODELS-FOLLOWUP-2450: the accounts the bill screen offers (GET energy/accounts, the generated answer): every account not paused. */
export const billAccounts = (r: Pick<Wire.EnergyAccountList, 'items'>): Wire.EnergyAccount[] => r.items.filter((a) => a.status !== 'paused');

/** The previous bills worth a line (GET energy/accounts/{id}/periods, newest first): a real bill (not a draft, not cancelled) with an amount.
 * `total` is absent from an answer without the money permission, so such a bill is left out instead of drawn as 0 ₪. */
export const billsWithTotal = <P extends Pick<Wire.EnergyAccountPeriod, 'bill'>>(periods: P[]): P[] =>
  periods.filter((x) => x.bill && x.bill.state !== 'void' && x.bill.state !== 'draft' && money(x.bill.total) != null);

/** The price per kWh of the house (GET energy/tariffs, the generated answer): the first fixed tariff whose current version has a price above 0;
 * null when there is none (no tariff, a tariff without a current version, a time-of-use tariff, a price the server left null). */
export function fixedTariffPrice(r: Pick<Wire.EnergyTariffList, 'items'>): number | null {
  const fixed = r.items.find((x) => x.kind === 'fixed' && x.current?.price);
  const v = fixed?.current?.price ? parseFloat(fixed.current.price) : NaN;
  return Number.isFinite(v) && v > 0 ? v : null;
}

// ---------------------------------------------------------------- water

/** What the water screen and its hub tile show. `today` / `month` null = no meter has a reading yet ("no data yet", never 0); `week` null = the
 * consumption read failed or sent no series. */
export interface WaterView {
  today: number | null; month: number | null; leaks: number; week: Pick<Wire.WaterTotalPoint, 'start' | 'litres'>[] | null; meters: number;
  /** FIX-MH4-2572 (MH4-03): false = the leak summary could not be read (never "0 leaks") */
  leakRead?: boolean;
  /** FIX-MH4-2572 (MH4-03): the meters (not retired) that do not report now */
  silent?: number;
}

/** FIX-MH4-2572 (MH4-03): what the leak pane may say. `unknown` = the leak read failed or no meter reports - never the green "no leak";
 * `partial` = no leak on the meters that report, some do not report. */
export type LeakState = 'leak' | 'unknown' | 'partial' | 'ok';
export function leakState(w: Pick<WaterView, 'leaks' | 'meters' | 'leakRead' | 'silent'>): LeakState {
  if (w.leaks > 0) return 'leak';
  const silent = w.silent ?? 0;
  if (w.leakRead === false || (w.meters > 0 && silent >= w.meters)) return 'unknown';
  return silent > 0 ? 'partial' : 'ok';
}

/** CR-RESPONSE-MODELS-FOLLOWUP-2450: the water view from the generated answers of GET infra/water/meters, events/summary and consumption
 * (the last two may have failed: their fallbacks carry only the field read here). Retired meters are left out. */
export function waterView(
  m: { items: (Pick<Wire.WaterMeter, 'status' | 'today_l' | 'month_l'> & Partial<Pick<Wire.WaterMeter, 'state'>>)[] },
  s: Pick<Wire.WaterEventsSummary, 'open_leaks'> | null,
  c: Pick<Wire.WaterConsumption, 'series'>,
): WaterView {
  const live = m.items.filter((x) => x.status !== 'retired');
  const sum = (k: 'today_l' | 'month_l') => (live.some((x) => x[k] != null) ? live.reduce((a, x) => a + (x[k] ?? 0), 0) : null);
  // FIX-MH4-2572 (MH4-03): `s` null = the leak summary failed (unknown, not 0); a paused or not-reporting meter is not watched now
  const silent = live.filter((x) => x.state != null && x.state !== 'reporting').length;
  return { today: sum('today_l'), month: sum('month_l'), leaks: s?.open_leaks ?? 0, week: c.series ?? null, meters: live.length, leakRead: s != null, silent };
}

const HE_DAY = [tr('א׳'), tr('ב׳'), tr('ג׳'), tr('ד׳'), tr('ה׳'), tr('ו׳'), tr('ש׳')];
/** The week's bars: seven local days ending today, each with its litres (null = no reading). */
export function weekBars(series: { start: string; litres: number | null }[] | null | undefined, today: Date = new Date()): [string, number | null][] {
  const out: [string, number | null][] = [];
  const by = new Map<string, number | null>();
  for (const s of series ?? []) {
    const d = new Date(s.start);
    by.set(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, s.litres == null ? null : Math.round(s.litres));
  }
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    out.push([i === 0 ? tr('היום') : HE_DAY[d.getDay()], by.get(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`) ?? null]);
  }
  return out;
}

/** Today against the mean of the other days that have a reading, as a whole percent (null without a usual day). */
export function vsUsual(bars: [string, number | null][]): number | null {
  const today = bars[bars.length - 1]?.[1];
  const rest = bars.slice(0, -1).map((b) => b[1]).filter((v): v is number => v != null && v > 0);
  if (today == null || !rest.length) return null;
  const usual = rest.reduce((a, b) => a + b, 0) / rest.length;
  return usual > 0 ? Math.round(((today - usual) / usual) * 100) : null;
}

// ---------------------------------------------------------------- house systems (view only)

export const TEMP_OK = new Set(['ok', 'off']);

/** FIX-MH4-2572 (MH4-03): the house systems' summary - what needs attention, and what does not report (unknown is its own state: "all
 * fine" only when nothing is unknown). `failed` = the parts whose last read failed (their earlier data, if any, is still shown). */
interface SysCountsIn {
  gen: { supply: string; items: { state: string }[] } | null;
  elev: { state: string; stale?: boolean | null }[];
  temps: { status: string; stale?: boolean | null }[];
  failed?: readonly string[];
}
/** The systems' sub-line and hub line: attention first, then "N not reporting", "all fine" only when nothing is unknown. */
export function sysLine(bad: number, unknown: number): string {
  if (bad) return plural(bad, tr('דבר אחד דורש תשומת לב'), tr('דברים דורשים תשומת לב'));
  if (unknown) return plural(unknown, tr('דבר אחד לא מדווח כרגע'), tr('דברים לא מדווחים כרגע'));
  return tr('הכל תקין');
}
export function sysCounts(s: SysCountsIn | null): { bad: number; unknown: number } {
  if (!s) return { bad: 0, unknown: 0 };
  const g = s.gen;
  const failed = new Set(s.failed ?? []);
  const bad = (g && g.supply !== 'mains' && g.supply !== 'unknown' ? 1 : 0) + (g ? g.items.filter((x) => x.state === 'fault' || x.state === 'alarm').length : 0)
    + s.elev.filter((e) => ['fault', 'out_of_service', 'fire_service'].includes(e.state) && !e.stale).length
    + s.temps.filter((t) => !TEMP_OK.has(t.status) && t.status !== 'unknown' && t.status !== 'offline' && !t.stale).length;
  const unknown = (g && g.supply === 'unknown' ? 1 : 0) + (g ? g.items.filter((x) => x.state === 'unknown').length : 0)
    + s.elev.filter((e) => e.stale || !(e.state in ELEVATOR_WORD) || e.state === 'unknown').length
    + s.temps.filter((t) => t.stale || t.status === 'unknown' || t.status === 'offline').length
    // a part whose last read failed is not up to date: one unknown thing (its earlier rows, if any, are still drawn)
    + ['gen', 'elev', 'temps'].filter((k) => failed.has(k)).length;
  return { bad, unknown };
}
export const ELEVATOR_WORD: Record<string, [string, string]> = {
  active: [tr('פועלת'), 'ok'], moving_up: [tr('פועלת'), 'ok'], moving_down: [tr('פועלת'), 'ok'], travelling: [tr('בנסיעה'), 'ok'], waiting: [tr('ממתינה'), 'ok'], door_open: [tr('דלת פתוחה'), 'ok'],
  out_of_service: [tr('לא בשימוש כרגע'), 'warn'], fault: [tr('תקלה'), 'warn'], fire_service: [tr('מצב חירום'), 'warn'], unknown: [tr('אין מידע עכשיו'), 'neutral'],
};
export const GEN_WORD: Record<string, [string, string]> = {
  standby: [tr('מוכן'), 'ok'], running: [tr('פועל'), 'warn'], starting: [tr('מתניע'), 'warn'], cooling: [tr('מתקרר'), 'warn'], alarm: [tr('יש התראה'), 'warn'], fault: [tr('תקלה'), 'warn'],
  unknown: [tr('אין מידע עכשיו'), 'neutral'],
};
export const SUPPLY_WORD: Record<string, [string, string, string]> = {
  mains: [tr('חשמל מהרשת'), tr('תקין'), 'ok'], generator: [tr('על גנרטור'), tr('אין חשמל מהרשת'), 'warn'], none: [tr('אין חשמל מהרשת'), tr('כדאי לבדוק'), 'warn'], unknown: [tr('אין מידע על החשמל'), tr('נבדוק שוב בקרוב'), 'neutral'],
};

// ---------------------------------------------------------------- the home map (a schematic plan, drawn from the rooms; never mirrored)

interface PlanBox { id: string; x: number; y: number; w: number; h: number }

/** A treemap of the floor's rooms in a 100 x 100 field, each room's area by its weight (its devices, at least 1), the heaviest first:
 * the field is split along its longer side into two groups of about equal weight, recursively. Deterministic; boxes never overlap. */
export function planBoxes(rooms: { id: string; weight: number }[], aspect = 1.6): PlanBox[] {
  const items = rooms.map((r) => ({ id: r.id, w: Math.max(1, r.weight) })).sort((a, b) => b.w - a.w || a.id.localeCompare(b.id));
  const out: PlanBox[] = [];
  const split = (list: typeof items, x: number, y: number, w: number, h: number) => {
    if (!list.length) return;
    if (list.length === 1) { out.push({ id: list[0].id, x, y, w, h }); return; }
    const total = list.reduce((a, b) => a + b.w, 0);
    let acc = 0;
    let k = 0;
    while (k < list.length - 1 && acc + list[k].w <= total / 2) acc += list[k++].w;
    if (k === 0) acc = list[k++].w;
    const f = acc / total;
    if (w * aspect >= h) { split(list.slice(0, k), x, y, w * f, h); split(list.slice(k), x + w * f, y, w * (1 - f), h); }
    else { split(list.slice(0, k), x, y, w, h * f); split(list.slice(k), x, y + h * f, w, h * (1 - f)); }
  };
  split(items, 0, 0, 100, 100);
  return out;
}

/** FIX-MH5-2573 (fifth review, the MH4-03 note): a home-systems read refused because the part is not offered to this person - 401 / 403
 * / 404 only. A 408 (time-out) or 429 (too many requests) is a FAILED read (the part counts as not reporting), never "no systems". */
export const notOfferedStatus = (status: number): boolean => status === 401 || status === 403 || status === 404;
