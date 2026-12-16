/**
 * CR-NOTICE106 - the TV board's pure logic (no DOM): the feed's shape, the playlist and its dwell, the hold, the "all together"
 * grid plan, the automatic day / night switch, the late-night dim, the window wording, the network state machine (live / stale /
 * offline / gone) and the UI strings. The rules are the approved mock-up's (docs/design/mockups/notice-106/tv.html), unchanged.
 */
import type { ScreenAnnouncement } from '../announce/screen-overlay';
import { countOne } from '../format/count-one';

import type { TransitScreen } from './transit-logic';

export type Severity = 'info' | 'alert' | 'critical';
export type Mode = 'rotation' | 'all' | 'focus';
export type Urgent = 'stage' | 'stay' | 'full' | 'band';
export type Net = 'live' | 'stale' | 'offline' | 'gone';

export interface FeedNotice {
  id: string;
  title: string;
  body: string;
  severity: Severity;
  starts_at: string;
  ends_at: string | null;
  pinned?: boolean;
  published_at?: string | null;
  dwell_s?: number;
  when?: string;
}

export interface FeedSlide {
  id: string;
  title: string;
  text: string;
  seconds?: number;
  image?: string;
}

export interface Display {
  template: 1 | 2 | 3;
  lang: 'he' | 'en';
  theme: 'day' | 'night' | 'auto';
  day_hours: string;
  layout: 'auto' | 'landscape' | 'portrait';
  urgent: Urgent;
  mode: Mode;
  rotate_s: number;
  hold: string;
  font_size: 's' | 'm' | 'l';
  font_scale: number;
  place: string;
  blocks: { clock: boolean; hebdate: boolean; welcome: boolean; weather: boolean; info: string[]; info_show?: boolean; promo: boolean; news: boolean; company_logo: boolean };
  weather: { hours: number };
  news: { feeds: { id?: string; name: string; url: string }[]; speed: 'slow' | 'normal' | 'fast' };
  night: { enabled: boolean; from: string; to: string; dim: number };
  burn_in: { shift: boolean };
  /** NOTICESAVER-295: the screen saver and the logo layout (absent on a board saved before 2.17.1 = off / 'a') */
  saver?: Saver;
  logos?: LogoLayout;
  /** TVOPT-295: the header, the "updated" line, the freed height and the company logo at night. In a board's stored settings a key is
   * present only when the board chose its own value (absent / null = the installation default); the TV feed always carries the
   * effective value. */
  header?: HeaderLayout | null;
  updated?: UpdatedLine | null;
  space?: SpaceUse | null;
  night_logo?: NightLogo | null;
  /** TVOPT-295 (owner 2026-10-25): the forecast row - 0 = as before (the entity's forecast entries), 1 = today only, 2..5 = days */
  weather_days?: number | null;
  /** TVNOTICE2-297 (owner 27.10): the idle board (no notice to show) - sw = the clock and SmplWise as before, both = the developer logo too */
  idle_logo?: IdleLogo | null;
  /** NOTICESLIDES-295: the building photo of template 2 (a URL the feed adds only when one is uploaded) */
  photo?: string;
  /** LOBBY-STYLES-2300: the building at night; only the luxury lobby styles use it */
  photo_night?: string;
  /** BUSTIMES-295: this screen's public-transport block (absent on a board saved before 2.22.0 = off) */
  transit?: Partial<TransitScreen>;
  /** BOARDV2-297: the V2 board options (same rules as the TVOPT-295 keys: own value, else the installation default) */
  design?: Design | null;
  board_layout?: BoardLayout | null;
  co_size?: CoSize | null;
  portrait_order?: PortraitOrder | null;
  next_row?: NextRow | null;
  /** LOBBY-STYLES-2300 */
  live_bg?: LiveBg | null;
  systems_status?: SystemsStatus | null;
  urgent_screen?: UrgentScreen | null;
  /** TV-FIT-2380: the footer's building chips when they do not fit beside the "updated" line - rows = a second footer row (the default;
   * portrait always), drop = one row, the healthy chips leave first (see tv-fit.ts). Absent / null = drop (TV-CHIPS-2381). */
  portrait_chips?: 'rows' | 'drop' | null;
  /** TV-FIT-2380: the safe-area (overscan) margin of this screen, percent of each side (0..5; absent = 0). The `?safe=` parameter of the
   * TV's own address overrides it (overscan belongs to the device, not to the board). */
  safe_margin?: number | null;
}

export type Saver = 'off' | 'wash' | 'cycle' | 'wave' | 'ambient';
export type LogoLayout = 'a' | 'b' | 'c';
export const SAVERS: Saver[] = ['off', 'wash', 'cycle', 'wave', 'ambient'];

/** The saver of a display: an unknown value reads as off. */
export function saverOf(d: Pick<Display, 'saver'>): Saver {
  return SAVERS.includes(d.saver as Saver) ? (d.saver as Saver) : 'off';
}

/** The logo layout of a display: an unknown value reads as the v4 layout 'a'. */
export function logoLayoutOf(d: Pick<Display, 'logos'>): LogoLayout {
  return d.logos === 'b' || d.logos === 'c' ? d.logos : 'a';
}

// ---------------------------------------------------------------- TVOPT-295: the one-row header and its companions

/** a = the company logo and the greeting together, SmplWise and the status at the other end of the same row; b = the greeting
 * centred in that row; c = the header as before (the separate bottom row stays). */
export type HeaderLayout = 'a' | 'b' | 'c';
/** place = "updated · <the board's place> HH:MM" (the approved preview wording, the default since TVNOTICE2-297); full = "updated HH:MM ·
 * board name" (the wording before); time = the time and the green dot; issues = nothing while live (the stale / offline notes still show). */
export type UpdatedLine = 'place' | 'full' | 'time' | 'issues';
/** TVNOTICE2-297: the idle board's logos - sw = SmplWise only (as before), both = the developer (company) logo too. */
type IdleLogo = 'sw' | 'both';
/** What the height freed by a one-row header goes to. */
type SpaceUse = 'bigger' | 'more' | 'mix';
/** The company logo on a dark surface: auto = the system logo settings, plate = always the white plate, invert = invert when possible. */
type NightLogo = 'auto' | 'plate' | 'invert';
export const HEADERS: HeaderLayout[] = ['a', 'b', 'c'];
export const UPDATED_LINES: UpdatedLine[] = ['place', 'full', 'time', 'issues'];
export const IDLE_LOGOS: IdleLogo[] = ['sw', 'both'];
export const SPACE_USES: SpaceUse[] = ['bigger', 'more', 'mix'];
export const NIGHT_LOGOS: NightLogo[] = ['auto', 'plate', 'invert'];
export const WEATHER_DAYS = [0, 1, 2, 3, 4, 5] as const;

const pick = <T extends string>(v: unknown, all: readonly T[], dflt: T): T => (all.includes(v as T) ? (v as T) : dflt);
export const headerOf = (d: Pick<Display, 'header'>): HeaderLayout => pick(d.header, HEADERS, 'c');
export const updatedOf = (d: Pick<Display, 'updated'>): UpdatedLine => pick(d.updated, UPDATED_LINES, 'place');
export const idleLogoOf = (d: Pick<Display, 'idle_logo'>): IdleLogo => pick(d.idle_logo, IDLE_LOGOS, 'sw');
export const spaceOf = (d: Pick<Display, 'space'>): SpaceUse => pick(d.space, SPACE_USES, 'bigger');
export const nightLogoOf = (d: Pick<Display, 'night_logo'>): NightLogo => pick(d.night_logo, NIGHT_LOGOS, 'auto');
export const weatherDaysOf = (d: Pick<Display, 'weather_days'>): number => (typeof d.weather_days === 'number' && (WEATHER_DAYS as readonly number[]).includes(d.weather_days) ? d.weather_days : 0);

/** TVOPT-295: the installation defaults of the four options (`notices.tv.*`); the factory values are the screen as it was. */
export interface TvDefaults { header: HeaderLayout; updated: UpdatedLine; space: SpaceUse; night_logo: NightLogo; weather_days: number; idle_logo: IdleLogo }
export const TV_FACTORY: TvDefaults = { header: 'c', updated: 'place', space: 'bigger', night_logo: 'auto', weather_days: 0, idle_logo: 'sw' };
export const TV_KEYS = ['header', 'updated', 'space', 'night_logo', 'weather_days', 'idle_logo'] as const;

/** The defaults as the API sent them, each value checked (a missing or unknown one reads as the factory value). */
export function tvDefaultsOf(raw: Partial<Record<keyof TvDefaults, unknown>> | null | undefined): TvDefaults {
  const r = raw ?? {};
  return { header: headerOf({ header: r.header as HeaderLayout }), updated: updatedOf({ updated: r.updated as UpdatedLine }), space: spaceOf({ space: r.space as SpaceUse }), night_logo: nightLogoOf({ night_logo: r.night_logo as NightLogo }), weather_days: weatherDaysOf({ weather_days: r.weather_days as number }), idle_logo: idleLogoOf({ idle_logo: r.idle_logo as IdleLogo }) };
}

/** A board's display with the four options resolved: its own value, else the installation default (the backend's effective_display). */
export function effectiveTv<D extends Partial<Pick<Display, (typeof TV_KEYS)[number]>>>(d: D, defaults: TvDefaults): Omit<D, (typeof TV_KEYS)[number]> & TvDefaults {
  return { ...d, header: d.header || defaults.header, updated: d.updated || defaults.updated, space: d.space || defaults.space, night_logo: d.night_logo || defaults.night_logo, weather_days: d.weather_days ?? defaults.weather_days, idle_logo: d.idle_logo || defaults.idle_logo };
}

/** TVNOTICE2-297: the text of the "updated" line around its time - place: "<label> · <place> <time>" (no place: the board name),
 * full: "<label> <time> · <board>". The caller draws the time between `before` and `after`; an empty name drops its separator. */
export function updatedLineParts(u: 'place' | 'full', c: { label: string; place: string; board: string }): { before: string; after: string } {
  const board = c.board.trim();
  const place = c.place.trim() || board;
  if (u === 'place') return { before: c.label + (place ? ' · ' + place : '') + ' ', after: '' };
  return { before: c.label + ' ', after: board ? ' · ' + board : '' };
}

// ---------------------------------------------------------------- BOARDV2-297: the V2 board (owner-approved mock-up 2026-10-26)

/** classic = the board as before; v2 = the V2 board (40 px margins, weather under the date, a fixed bus area per layout, Heebo, gold);
 * NOTICEBOARD-STYLES-2300: ink = the e-paper station display, sign = the wayfinding signage (maintenance-area styles; neither is a default). */
export type Design = 'classic' | 'v2' | 'ink' | 'sign' | 'lumen' | 'axis' | 'prism' | 'gallery' | 'concierge' | 'stone';
/** LOBBY-STYLES-2300: live background of the lobby styles (auto = measured on the screen and degraded; full / frozen / off = fixed by the administrator). */
export type LiveBg = 'auto' | 'full' | 'frozen' | 'off';
/** The building systems line of the luxury styles: only when something is wrong (default), or always. */
export type SystemsStatus = 'problems' | 'always';
/** How an urgent notice takes the screen: the style decides (hi-tech: while in the rotation; luxury: first minute), first minute only, or always. */
export type UrgentScreen = 'style' | 'minute' | 'always';
/** The V2 layout: side = an information column (clock, date, weather, bus panel); strip = a full-width bus row; slide = a full-stage bus slide. */
export type BoardLayout = 'side' | 'strip' | 'slide';
/** The tenant logo's height in the V2 header: auto = the system logo settings, else 72 / 96 / 120 / 144 px. */
type CoSize = 'auto' | 's' | 'm' | 'l' | 'xl';
/** The portrait V2 board below the clock row: the bus panel first, or the notices first. */
type PortraitOrder = 'bus' | 'notices';
type NextRow = 'show' | 'hide';
export const DESIGNS: Design[] = ['classic', 'v2', 'ink', 'sign', 'lumen', 'axis', 'prism', 'gallery', 'concierge', 'stone'];
export const LIVE_BGS: LiveBg[] = ['auto', 'full', 'frozen', 'off'];
export const SYSTEMS_STATUSES: SystemsStatus[] = ['problems', 'always'];
export const URGENT_SCREENS: UrgentScreen[] = ['style', 'minute', 'always'];
export const BOARD_LAYOUTS: BoardLayout[] = ['side', 'strip', 'slide'];
export const CO_SIZES: CoSize[] = ['auto', 's', 'm', 'l', 'xl'];
export const PORTRAIT_ORDERS: PortraitOrder[] = ['bus', 'notices'];
export const NEXT_ROWS: NextRow[] = ['show', 'hide'];
export const CO_SIZE_PX: Record<Exclude<CoSize, 'auto'>, number> = { s: 72, m: 96, l: 120, xl: 144 };

export interface Tv2Defaults { design: Design; board_layout: BoardLayout; co_size: CoSize; portrait_order: PortraitOrder; next_row: NextRow; live_bg: LiveBg; systems_status: SystemsStatus; urgent_screen: UrgentScreen }
export const TV2_FACTORY: Tv2Defaults = { design: 'classic', board_layout: 'side', co_size: 'auto', portrait_order: 'bus', next_row: 'show', live_bg: 'auto', systems_status: 'problems', urgent_screen: 'style' };
const TV2_KEYS = ['design', 'board_layout', 'co_size', 'portrait_order', 'next_row', 'live_bg', 'systems_status', 'urgent_screen'] as const;
const TV2_ALLOWED: { [K in keyof Tv2Defaults]: readonly Tv2Defaults[K][] } = { design: DESIGNS, board_layout: BOARD_LAYOUTS, co_size: CO_SIZES, portrait_order: PORTRAIT_ORDERS, next_row: NEXT_ROWS, live_bg: LIVE_BGS, systems_status: SYSTEMS_STATUSES, urgent_screen: URGENT_SCREENS };

/** One V2 option of a display (the feed always carries the effective value; an unknown or absent one reads as the factory value). */
export function tv2Of<K extends keyof Tv2Defaults>(d: Partial<Record<K, unknown>> | null | undefined, k: K): Tv2Defaults[K] {
  return pick(d?.[k], TV2_ALLOWED[k] as readonly string[], TV2_FACTORY[k] as string) as Tv2Defaults[K];
}

/** The V2 defaults as the API sent them, each value checked. */
export function tv2DefaultsOf(raw: Partial<Record<keyof Tv2Defaults, unknown>> | null | undefined): Tv2Defaults {
  return Object.fromEntries(TV2_KEYS.map((k) => [k, tv2Of(raw, k)])) as unknown as Tv2Defaults;
}

/** A board's display with the V2 options resolved: its own value, else the installation default. */
export function effectiveTv2(d: Partial<Record<keyof Tv2Defaults, unknown>>, defaults: Tv2Defaults): Tv2Defaults {
  return Object.fromEntries(TV2_KEYS.map((k) => [k, d[k] ? tv2Of(d, k) : defaults[k]])) as unknown as Tv2Defaults;
}

/** The text scale of the body (clock, date, weather, notices) under a one-row header: the freed height makes them larger
 * (bigger 1.16, mix 1.08); the header as before (c) and `more` keep the sizes. */
export function spaceGrow(header: HeaderLayout, space: SpaceUse): number {
  if (header === 'c') return 1;
  return space === 'bigger' ? 1.16 : space === 'mix' ? 1.08 : 1;
}

/** One more card / row of notices under a one-row header (more, mix); never with the header as before. */
export function spaceExtra(header: HeaderLayout, space: SpaceUse): boolean {
  return header !== 'c' && (space === 'more' || space === 'mix');
}

/** How many other notices the focus mode lists next to the current one (3, one more with the extra card). */
export function othersMax(extra: boolean): number {
  return extra ? 4 : 3;
}

/** The "all together" page plan with the extra row: one more row of cells per page (the columns stay). */
export function gridPlanExtra(n: number, wide: boolean, portrait: boolean, extra: boolean): { per: number; cols: number; rows: number; pages: number } {
  const p = gridPlan(n, wide, portrait);
  if (!extra) return p;
  const basePer = portrait ? 4 : wide ? 6 : 4;
  const cap = basePer + p.cols;
  const per = Math.max(1, Math.min(cap, n));
  const rows = Math.max(1, Math.ceil(per / p.cols));
  return { per, cols: p.cols, rows, pages: Math.max(1, Math.ceil(n / per)) };
}

/** The dark-surface mode the TV hands to chooseCompanyLogo: the board's night_logo over the system logo setting. `invert` uses the
 * dark file when there is one, else the CSS invert only when the light file has a transparent background (an opaque logo would
 * become a dark box), else the plate. */
export function nightLogoMode(choice: NightLogo, system: 'plate' | 'file' | 'invert', hasDark: boolean, lightTransparent: boolean): 'plate' | 'file' | 'invert' {
  if (choice === 'auto') return system;
  if (choice === 'plate') return 'plate';
  if (hasDark) return 'file';
  return lightTransparent ? 'invert' : 'plate';
}

/** The burn-in drift (mock-up v4 + saver): 8 positions of at most 12 px, one step per 45 s, eased over 8 s. `cycle` replaces it by a CSS orbit. */
export const DRIFT: readonly (readonly [number, number])[] = [[0, 0], [10, 5], [3, 11], [-8, 8], [-12, 0], [-7, -9], [2, -12], [10, -6]];
export const DRIFT_MS = 45_000;
/** The `cycle` saver runs the wash once per this interval (10 minutes). */
export const CYCLE_WASH_MS = 600_000;
/** The `ambient` saver moves the dim clock between these positions (percent of the canvas), one step per 30 s. */
export const AMBIENT_SPOTS: readonly (readonly [number, number])[] = [[10, 14], [52, 8], [62, 46], [36, 62], [12, 40], [48, 26], [24, 64], [58, 20]];

export interface Feed {
  board: { name: string; slug: string; version: number; /** ANNOUNCEB-295: seconds between polls while this board is an announcement screen */ announce_poll_s?: number; display: Display; building: string; tz: string; logos: { company?: string; company_dark?: string }; /** CR-LOGOS295: how the TV draws the company logo (absent without one) */ brand?: { size: 's' | 'm' | 'l' | 'xl'; company_size?: 's' | 'm' | 'l' | 'xl'; dark_mode: 'plate' | 'file' | 'invert'; name: string } };
  now: string;
  notices: FeedNotice[];
  /** TVOPT-295: days (today first, one per local day, lo when known) only while the board's weather_days is 2..5 */
  weather?: { now: { t: number; condition: string; text: string }; hours: { at: string; t: number; condition: string }[]; days?: { date: string; t: number; lo?: number; condition: string }[] };
  /** NOTICESLIDES-295: the promo / info slides (only while the board's `promo` block is on and there is at least one) */
  slides?: FeedSlide[];
  info?: { kind: string; label: string; state: 'ok' | 'warn' | 'alarm' | 'off'; text: string }[];
  news?: { source: string; title: string; /** NOTICERSS-295: the source's logo (a URL read with the board token) */ logo?: string }[];
  sun?: { rise: string; set: string; candles?: string };
  control?: { seq: number; cmd: 'next' | 'prev' | 'pause' | 'play' };
  /** ANNOUNCEB-295: a voice announcement addressed to this board right now (text only), drawn over the page until `until` */
  announcement?: ScreenAnnouncement;
}

export const SIZES: Record<Display['font_size'], number> = { s: 0.78, m: 0.9, l: 1 };
export const SEV_LOOK: Record<Severity, 'alarm' | 'warn' | 'acc'> = { critical: 'alarm', alert: 'warn', info: 'acc' };
export const NEWS_SPEED: Record<Display['news']['speed'], number> = { slow: 80, normal: 120, fast: 170 };
export const POLL_MS = 30_000;
const TAKEOVER_MS = 60_000;

const STRINGS = {
  he: {
    // i18n-keep-start: a module that cannot read the language packs (separate notice-tv bundle) with its own he / en table: the Hebrew side beside English
    welcome: 'ברוכים הבאים', urgent: 'הודעה דחופה', alert: 'חשוב', paused: 'מושהה', news: 'חדשות', empty: 'אין הודעות כרגע', niceDay: 'יום נעים',
    gone: 'הלוח אינו פעיל', goneHint: 'פנו להנהלת הבניין · המסך ממשיך לבדוק', offline: 'הלוח מנותק מהמערכת · מוצגות ההודעות האחרונות', staleFrom: 'לא מעודכן מ-{t}',
    updated: 'עודכן', more: 'ועוד {n} הודעות', permanent: 'קבוע', next: 'בהמשך', ofN: '{i} מתוך {n}', slideWord: 'שקופית', infoWord: 'מידע', annUrgent: 'הודעה קולית דחופה', annNormal: 'הודעה קולית', shownUntil: 'מוצג עד {t}', until: 'עד {d}', today: 'היום', tomorrow: 'מחר', candles: 'כניסת שבת {t}', urgentWord: 'דחוף', greetMorning: 'בוקר טוב', greetNoon: 'צהריים טובים', greetEvening: 'ערב טוב', greetNight: 'לילה טוב', fromMgmt: 'מהנהלת הבניין', poweredBy: 'מופעל על ידי SmplWise Arx',
    // i18n-keep-end
  },
  en: {
    welcome: 'Welcome', urgent: 'Urgent notice', alert: 'Important', paused: 'Paused', news: 'News', empty: 'No notices right now', niceDay: 'Have a nice day',
    gone: 'This board is not active', goneHint: 'Please contact the building management · this screen keeps checking', offline: 'The board is offline · showing the last notices',
    staleFrom: 'Not updated since {t}', updated: 'Updated', more: '{n} more notices', permanent: 'Ongoing', next: 'Up next', ofN: '{i} of {n}', slideWord: 'Slide', infoWord: 'Info', annUrgent: 'Urgent voice announcement', annNormal: 'Voice announcement', shownUntil: 'Shown until {t}', until: 'Until {d}', today: 'today',
    tomorrow: 'tomorrow', candles: 'Candle lighting {t}', urgentWord: 'Urgent', greetMorning: 'Good morning', greetNoon: 'Good afternoon', greetEvening: 'Good evening', greetNight: 'Good night', fromMgmt: 'From the building management', poweredBy: 'Powered by SmplWise Arx',
  },
};
export type StrKey = keyof typeof STRINGS.he;

export function str(lang: 'he' | 'en', key: StrKey, vars?: Record<string, string | number>): string {
  const raw = (STRINGS[lang] ?? STRINGS.he)[key];
  return vars ? countOne(raw, vars).replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : raw;
}

export function sevLabel(lang: 'he' | 'en', s: Severity): string {
  return s === 'critical' ? str(lang, 'urgent') : s === 'alert' ? str(lang, 'alert') : '';
}

// ---------------------------------------------------------------- the playlist (section 8.5 / 8.6)

export interface Item {
  n: FeedNotice;
  dwell: number;
  /** NOTICESLIDES-295: set when the item is a promo slide (`n` is then a stand-in with the id `slide:<id>`) */
  slide?: FeedSlide;
  /** BUSTIMES-295: set when the item is the rotating bus-times slide (`n` is then a stand-in with the id `transit`) */
  transit?: boolean;
}

/** Ticks of the board's interval: a notice's own dwell_s wins, else x2 for the urgent one and for a long body (> 110 characters). */
export function ticks(n: FeedNotice, rotateS: number): number {
  if (n.dwell_s) return Math.max(1, Math.round(n.dwell_s / rotateS));
  return n.severity === 'critical' || (n.body || '').length > 110 ? 2 : 1;
}

/** The playlist: the urgent notice(s) first (the feed's own order: pinned, severity, newest), then the rest. With `band` the urgent
 * notice lives in the strip and leaves the rotation (the v3 comparison layout). */
export function playlist(notices: FeedNotice[], d: Pick<Display, 'urgent' | 'rotate_s'>): Item[] {
  const list = d.urgent === 'band' ? notices.filter((n) => n.severity !== 'critical') : notices.slice();
  list.sort((a, b) => (a.severity === 'critical' ? 0 : 1) - (b.severity === 'critical' ? 0 : 1));
  return list.map((n) => ({ n, dwell: ticks(n, d.rotate_s) }));
}

/** NOTICESLIDES-295: the promo slides after the notices, in the rotation only (the mock-up's rule: "all together" and "focus" never show them).
 * A slide stays `seconds` on the screen (the board's interval when it names none), in ticks of the board's interval. */
export function withSlides(list: Item[], slides: FeedSlide[] | undefined, d: Pick<Display, 'mode' | 'rotate_s' | 'blocks'>): Item[] {
  if (d.mode !== 'rotation' || !d.blocks?.promo || !slides?.length) return list;
  const rot = Math.max(1, d.rotate_s || 12);
  const cards = slides.map((slide) => ({
    n: { id: 'slide:' + slide.id, title: slide.title, body: slide.text, severity: 'info' as Severity, starts_at: '', ends_at: null },
    dwell: Math.max(1, Math.round((slide.seconds || rot) / rot)),
    slide,
  }));
  return [...list, ...cards];
}

/** BUSTIMES-295: the bus-times slide at the end of the rotation (layout `slide`, rotation mode only; the caller passes `include` false while the
 * data is unusable, so an expired board skips the slide). It stays `dwell_s` seconds, in ticks of the board's interval. */
export function withTransit(list: Item[], include: boolean, dwellS: number, rotateS: number): Item[] {
  if (!include) return list;
  const rot = Math.max(1, rotateS || 12);
  return [...list, { n: { id: 'transit', title: '', body: '', severity: 'info' as Severity, starts_at: '', ends_at: null }, dwell: Math.max(1, Math.round((dwellS || 15) / rot)), transit: true }];
}

export function bandNotice(notices: FeedNotice[], d: Pick<Display, 'urgent'>): FeedNotice | null {
  return d.urgent === 'band' ? notices.find((n) => n.severity === 'critical') ?? null : null;
}

/** The held item: an explicit hold from the display tab, or the urgent notice when the rule is "stays". -1 = none. */
export function heldIndex(list: Item[], d: Pick<Display, 'hold' | 'urgent'>): number {
  if (d.hold) {
    const i = list.findIndex((x) => x.n.id === d.hold);
    if (i >= 0) return i;
  }
  if (d.urgent === 'stay') return list.findIndex((x) => x.n.severity === 'critical');
  return -1;
}

/** How many cells of "all together" fit a page, by the stage's width and orientation (readable from 4 m first). */
export function gridPlan(n: number, wide: boolean, portrait: boolean): { per: number; cols: number; rows: number; pages: number } {
  let per = portrait ? 4 : wide ? 6 : 4;
  let cols: number;
  if (portrait) cols = 1;
  else if (wide) cols = n <= 3 ? n : n === 4 ? 2 : 3;
  else cols = n <= 1 ? 1 : 2;
  cols = Math.max(1, cols);
  per = Math.max(1, Math.min(per, n));
  const rows = Math.max(1, Math.ceil(per / cols));
  return { per, cols, rows, pages: Math.max(1, Math.ceil(n / per)) };
}

/** The urgent takeover: a critical notice in its first minute after publication, unless the rule is the band. */
export function takeoverNotice(notices: FeedNotice[], d: Pick<Display, 'urgent'>, nowMs: number): FeedNotice | null {
  if (d.urgent === 'band') return null;
  for (const n of notices) {
    if (n.severity !== 'critical' || !n.published_at) continue;
    const at = Date.parse(n.published_at);
    if (Number.isFinite(at) && nowMs - at >= 0 && nowMs - at < TAKEOVER_MS) return n;
  }
  return null;
}

// ---------------------------------------------------------------- time, day / night

export interface Clock {
  h: number;
  m: number;
  weekday: number; // 0 = Sunday
  y: number;
  mo: number;
  d: number;
}

/** Wall-clock fields of an instant in the board's zone (Intl; a broken zone falls back to the TV's own). */
export function clockIn(tz: string, at: Date): Clock {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(at);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
    return { h: +g('hour') % 24, m: +g('minute'), weekday: wd < 0 ? at.getDay() : wd, y: +g('year'), mo: +g('month'), d: +g('day') };
  } catch {
    return { h: at.getHours(), m: at.getMinutes(), weekday: at.getDay(), y: at.getFullYear(), mo: at.getMonth() + 1, d: at.getDate() };
  }
}

export function hm(s: string | undefined | null): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s || '');
  return m ? +m[1] + +m[2] / 60 : null;
}

/** day | night: configured hours (`HH:MM-HH:MM`), else the sun (sunrise + 15 min -> day, sunset - 15 min -> night), else 07:00-19:00. */
export function autoTheme(c: Clock, dayHours: string, sun?: { rise: string; set: string }): 'day' | 'night' {
  const h = c.h + c.m / 60;
  let from: number | null = null;
  let to: number | null = null;
  const parts = (dayHours || '').split('-');
  if (parts.length === 2) {
    from = hm(parts[0]);
    to = hm(parts[1]);
  }
  if (from === null || to === null) {
    const r = hm(sun?.rise);
    const s = hm(sun?.set);
    if (r !== null && s !== null) {
      from = r + 0.25;
      to = s - 0.25;
    } else {
      from = 7;
      to = 19;
    }
  }
  return h >= from && h < to ? 'day' : 'night';
}

export function themeOf(d: Pick<Display, 'theme' | 'day_hours'>, c: Clock, sun?: { rise: string; set: string }): 'day' | 'night' {
  return d.theme === 'day' || d.theme === 'night' ? d.theme : autoTheme(c, d.day_hours, sun);
}

/** The late-night dim window (it may cross midnight); a critical notice wakes the screen. */
export function nightDim(d: Pick<Display, 'night'>, c: Clock, anyCritical: boolean): boolean {
  if (!d.night.enabled || anyCritical) return false;
  const h = c.h + c.m / 60;
  const f = hm(d.night.from);
  const t = hm(d.night.to);
  if (f === null || t === null || f === t) return false;
  return f < t ? h >= f && h < t : h >= f || h < t;
}

/** The brightness of the late-night dim: `night.dim` 0.5 -> .58 (the mock-up's value), 1 -> 1. */
export function dimBrightness(dim: number): number {
  return Math.round((1 - (1 - Math.max(0.3, Math.min(1, dim))) * 0.84) * 100) / 100;
}

const two = (n: number) => ('0' + n).slice(-2);

export function timeText(c: Clock): string {
  return two(c.h) + ':' + two(c.m);
}

/** The window line of a notice: its own wording (when_text), else derived in the board's zone. */
export function whenText(n: FeedNotice, tz: string, now: Date, lang: 'he' | 'en'): string {
  if (n.when) return n.when;
  const end = n.ends_at ? new Date(n.ends_at) : null;
  const start = new Date(n.starts_at);
  if (!end || Number.isNaN(end.getTime())) return str(lang, 'permanent');
  const ce = clockIn(tz, end);
  const cs = clockIn(tz, start);
  const cn = clockIn(tz, now);
  const dm = (c: Clock) => two(c.d) + '.' + two(c.mo);
  const dayKey = (c: Clock) => c.y * 10000 + c.mo * 100 + c.d;
  const tomorrow = clockIn(tz, new Date(now.getTime() + 86_400_000));
  if (n.severity === 'critical') {
    const day = dayKey(ce) === dayKey(cn) ? str(lang, 'today') : dayKey(ce) === dayKey(tomorrow) ? str(lang, 'tomorrow') : dm(ce);
    return str(lang, 'until', { d: day + ' ' + timeText(ce) });
  }
  if (dayKey(cs) === dayKey(ce)) {
    let wd = '';
    try {
      wd = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'he-IL', { weekday: 'long', timeZone: tz }).format(start);
    } catch {
      wd = '';
    }
    return (wd ? wd + ' ' : '') + dm(cs) + ' · ' + timeText(cs) + '–' + timeText(ce);
  }
  return dm(cs) + ' – ' + dm(ce);
}

// ---------------------------------------------------------------- the network state machine (section 8.5)

export interface NetState {
  lastOk: number; // ms of the last good poll
  misses: number;
  gone: boolean;
  goneProbes?: number; // consecutive 404 answers while gone (CU2-11): spaces the slow probe
}

export function netOf(s: NetState, nowMs: number): Net {
  if (s.gone) return 'gone';
  if (s.lastOk && nowMs - s.lastOk >= 10 * 60_000) return 'offline';
  if (s.misses >= 3) return 'stale';
  return 'live';
}

/** CU2-11: a "not found" answer (the board or the module is switched off for a while) must never end the polling: while gone the screen
 * keeps asking, slowly - 1, 2, 4, 8 minutes, then every 10 - far under the server's 20-misses-per-10-minutes limit, and a 200 brings it back. */
const GONE_PROBE_MS = 60_000;
const GONE_PROBE_MAX_MS = 10 * 60_000;
export function nextPollMs(s: NetState, normalMs: number): number {
  if (!s.gone) return normalMs;
  return Math.min(GONE_PROBE_MAX_MS, GONE_PROBE_MS * 2 ** Math.max(0, Math.min((s.goneProbes ?? 1) - 1, 6)));
}

export function onPoll(s: NetState, status: number, nowMs: number): NetState {
  if (status === 200 || status === 304) return { lastOk: nowMs, misses: 0, gone: false };
  if (status === 404) return { ...s, gone: true, goneProbes: (s.goneProbes ?? 0) + 1 };
  return { ...s, misses: s.misses + 1 };
}

// ---------------------------------------------------------------- text helpers

/** Text or a "..." / '...' attribute value for innerHTML. CR-TV-FONTS-ESCAPE-2443 (review 08:F05): the single quote too. */
export function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** A number from the feed for innerHTML (the feed is cast, never validated: JSON may carry a string where the type says number). A finite
 * number prints exactly as the old concatenation did; anything else is escaped text (CR-TV-FONTS-ESCAPE-2443, review 08:F05). */
export function num(x: unknown): string {
  return typeof x === 'number' && Number.isFinite(x) ? String(x) : esc(String(x));
}

/**
 * NOTICERSS-295: one ticker item - the headline, then the source: its logo (a light chip behind it, so a dark logo reads on the dark theme
 * too) and its NAME, never the address. `logoSrc` is the blob URL the page loaded for `n.logo` ('' = not loaded / no logo: the name alone,
 * exactly the markup of 2.19.0). The name is cut by CSS (`max-inline-size`, ellipsis) and isolated (`dir="auto"`) so an Arabic / Hebrew /
 * Latin name does not reorder the headline next to it.
 */
export function tickerItemHtml(n: { source: string; title: string; logo?: string }, logoSrc: string): string {
  const lg = n.logo && logoSrc ? '<span class="slg" aria-hidden="true"><img alt="" src="' + esc(logoSrc) + '"></span>' : '';
  return '<span class="h" dir="rtl">' + tx(n.title) + '</span>' + lg + '<em dir="auto" title="' + esc(n.source) + '">' + esc(n.source) + '</em><i class="sep" aria-hidden="true"></i>';
}

/** A numeric range ('10:00–12:00', '02.11 – 05.11') becomes one left-to-right run inside the Hebrew line. */
export function tx(s: string): string {
  return esc(s).replace(/(\d[\d:.]*\s*[–-]\s*\d[\d:.]*)/g, '<bdi dir="ltr" class="num">$1</bdi>');
}

/** The token of the TV link: `#t=<token>` in the fragment (never sent to a server). */
export function tokenFrom(hash: string): string {
  const m = /(?:^#|&)t=([A-Za-z0-9_-]{20,128})/.exec(hash || '');
  return m ? m[1] : '';
}

/** The board's slug: `/b/<slug>` (the product), else `?board=` (development and the tests). */
export function slugFrom(pathname: string, search: string): string {
  const m = /\/b\/([a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?)\/?$/.exec(pathname || '');
  if (m) return m[1];
  const q = new URLSearchParams(search).get('board') || '';
  return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(q) ? q : '';
}

export function remoteKey(key: string): 'next' | 'prev' | 'toggle' | null {
  const map: Record<string, 'next' | 'prev' | 'toggle'> = { ArrowLeft: 'next', ArrowRight: 'prev', MediaTrackNext: 'next', MediaTrackPrevious: 'prev', MediaPlayPause: 'toggle', ' ': 'toggle', Enter: 'toggle', p: 'toggle' };
  return map[key] ?? null;
}
