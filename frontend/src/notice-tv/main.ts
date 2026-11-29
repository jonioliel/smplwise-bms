/**
 * CR-NOTICE106 - the TV board page (`/b/<slug>#t=<token>`; Settings previews it in an iframe with `?embed=1&preview=<board id>`).
 *
 * The rendering is the approved mock-up's (docs/design/mockups/notice-106/tv.html, v4 round 4): the same markup, the same classes,
 * the same stylesheet (tv.css is generated from it), the same canvas fit, shrink-to-fit, rotation, remote keys and drift - driven by
 * the board's feed instead of fake data. Differences that the product needs: the data come from the feed (polled every 30 s with
 * If-None-Match), the token from the URL fragment, the clock from the installation's zone, the company logo through the token, the
 * CSP (no inline style attributes: the grid sizes are set through the CSSOM), and the stale / offline / gone states are real.
 *
 * NOTICESAVER-295: the board's screen saver (`display.saver`: off / wash / cycle / wave / ambient, drawn as the mock-up's `#saver` layer),
 * the logo layout (`display.logos`: a / b / c) and the mock-up's drift values. Test hooks `?saver=` and `?logos=` override both.
 *
 * TVOPT-295: the one-row header (`display.header`: a / b; c = as before), the "updated" line (`display.updated`), what the freed
 * height goes to (`display.space`) and the company logo on the dark screen (`display.night_logo`). Test hook `?header=`.
 *
 * Test hooks (never used by a real TV): `?clock=fixed` (09:12 on 23.10.2026 in the board's zone, ticker frozen, no rotation / drift
 * timers), `?now=<ISO>` (a fixed instant).
 */
import './tv.css';
import './tv-v2.css'; // BOARDV2-297: the V2 board, scoped to #cv[data-design="v2"] (loaded after tv.css on purpose)
// LOBBY-STYLES-2300 / CR-TV-FONTS-ESCAPE-2443: the OFL lobby fonts are NOT imported here; lobbyFonts() loads the active style family's sheet
import './tv-hitech.css'; // LOBBY-STYLES-2300: Lumen, Axis, Prism
import './tv-luxury.css'; // LOBBY-STYLES-2300: Gallery, Concierge, Stone
import './tv-skins.css'; // NOTICEBOARD-STYLES-2300: the Ink and Sign styles, scoped to #nbk (their own root; every class is nb-prefixed)
import { overlayHtml, overlayKey, pollMs, visibleNow } from '../announce/screen-overlay'; // ANNOUNCEB-295: the announcement overlay's pure rules
import { swLogoSvg } from '../design/sw-logo-art'; // the approved SmplWise logo (developer kit artwork), inline SVG: the TV page is served at /b/<slug> and reaches no other file
import { LOGO_SCALE, chooseCompanyLogo } from '../design/brand-choice';
import {
  AMBIENT_SPOTS, CYCLE_WASH_MS, DRIFT, DRIFT_MS, HEADERS, NEWS_SPEED, POLL_MS, SAVERS, SEV_LOOK, SIZES, bandNotice, clockIn, dimBrightness, esc, num, gridPlanExtra, headerOf, heldIndex, logoLayoutOf, netOf, nightDim,
  nightLogoMode, nightLogoOf, onPoll, othersMax, playlist, remoteKey, withSlides, saverOf, sevLabel, slugFrom, spaceExtra, spaceGrow, spaceOf, str, takeoverNotice, themeOf, tickerItemHtml, timeText, tokenFrom, tx, updatedOf, weatherDaysOf, whenText, withTransit,
  idleLogoOf, updatedLineParts, nextPollMs,
  type Clock, type Display, type Feed, type FeedNotice, type FeedSlide, type HeaderLayout, type Item, type LogoLayout, type NetState, type Saver, type UpdatedLine,
  BOARD_LAYOUTS, CO_SIZE_PX, tv2Of, type BoardLayout, type Design,
} from './tv-logic';
import { effective, hasPanel, slideWanted, transitOf, transitRetryMs, transitTick, ts, type TransitDigest } from './transit-logic';
import { sidePanel, slidePanel, stripPanel, type TransitCtx } from './transit-view';
import { v2Panel, v2Slide, v2Strip, type V2TransitCtx } from './v2-transit';
import { createSkinBoard, type SkinBoard, type SkinInput } from './skin-board';
import { chipFitOf, dropOrder, logoArea, safeInset, safeMarginOf, type ChipFit } from './tv-fit'; // TV-FIT-2380
import { hebrewDate } from './heb-date'; // TV-FIT-2380: the Hebrew date on browsers without the Hebrew calendar
import { familyOf, isSkin, type Skin } from './skin-logic';

const Q = new URLSearchParams(location.search);
const root = document.documentElement;
const body = document.body;
const EMBED = Q.get('embed') === '1';
const PREVIEW = /^[A-Za-z0-9_-]{1,64}$/.test(Q.get('preview') || '') ? (Q.get('preview') as string) : '';
const FIXED = Q.get('clock') === 'fixed';
const NOW_Q = Q.get('now');
const SLUG = slugFrom(location.pathname, location.search);
const TOKEN = tokenFrom(location.hash);
const API = new URL('api/v1/', document.baseURI).toString();
if (FIXED) body.classList.add('frozen');
if (EMBED) body.classList.add('embed'); // inside the Settings preview iframe (no other difference: the preview IS the TV)

const cv = document.getElementById('cv') as HTMLElement;
const host = document.getElementById('host') as HTMLElement; // TV-FIT-2380: inset by the safe-area margin; the canvas fits inside it
const shift = cv.querySelector('.shift') as HTMLElement;
const pg = cv.querySelector('.pg') as HTMLElement;
const take = cv.querySelector('.take') as HTMLElement;
const ann = cv.querySelector('.ann') as HTMLElement;

let feed: Feed | null = null;
let draftDisplay: Partial<Display> | null = null;
let net: NetState = { lastOk: 0, misses: 0, gone: false };
let etag = '';
let companyUrl: Record<'light' | 'dark', string> = { light: '', dark: '' };
let companySrc: Record<'light' | 'dark', string> = { light: '', dark: '' }; // blob URLs of the loaded logo files (CR-LOGOS295)
const hasCompany = (): boolean => !!(companySrc.light || companySrc.dark);
let companyAlpha = false; // TVOPT-295: the light file has a transparent background (an invert then reads as a logo, not a dark box)
let companyRatio = 0; // TV-FIT-2380 (H7): width / height of the light file (0 = unknown / none): the logo box is sized by area
// NOTICESLIDES-295: the slide pictures and the building photo are read with the board token like the logo, so they live as blob URLs
const slideSrc = new Map<string, string>(); // feed image URL -> blob URL
let photoUrl = '';
let photoSrc = '';
let photoNightUrl = ''; // LOBBY-STYLES-2300: the building at night (luxury lobby styles)
let photoNightSrc = '';
let lastControl = -1;
let forceTheme = '';
// BUSTIMES-295: the bus-times digest (the server's, from its cache), when it arrived (a stopwatch: the building may be offline) and the
// offset between the server's clock and this screen's, so the minutes count to the server's instant
let transit: TransitDigest | null = null;
let transitRecv = 0;
let transitOffset = 0;
let transitSig = '';
let transitKey = '';

function nowDate(): Date {
  if (NOW_Q) {
    const t = Date.parse(NOW_Q);
    if (Number.isFinite(t)) return new Date(t);
  }
  if (FIXED) return fixedInstant();
  return new Date();
}

/** 09:12 on Friday 23.10.2026 in the board's zone (the mock-up's `clock=fixed`). */
function fixedInstant(): Date {
  const tz = feed?.board.tz || 'Asia/Jerusalem';
  const guess = Date.UTC(2026, 9, 23, 9, 12);
  const c = clockIn(tz, new Date(guess));
  const off = (c.h * 60 + c.m - (9 * 60 + 12)) * 60_000;
  return new Date(guess - off);
}

function transitNow(): number {
  return FIXED || NOW_Q ? nowDate().getTime() : Date.now() + transitOffset;
}

/** The digest as it should be treated now (offline ageing, see transit-logic.effective); null while the board does not show transit. */
function transitView(): TransitDigest | null {
  if (!transitOf(display()).enabled) return null;
  return effective(transit, FIXED || NOW_Q ? 0 : Date.now() - transitRecv);
}

/** What the panel was drawn from: the digest's state, the minute (the countdown) and which poll it came from. */
function tkey(tv: TransitDigest | null): string {
  return transitTick(tv, transitNow()) + ':' + transitRecv;
}

function transitCtx(): TransitCtx {
  return { lang: lang(), nowMs: transitNow(), elapsedMs: FIXED || NOW_Q ? 0 : Math.max(0, Date.now() - transitRecv) };
}

// ---------------------------------------------------------------- BOARDV2-297: the V2 board

/** Is the V2 board in force: the board's `design` (own value, else the installation default), or the `?design=` test hook. */
function v2On(): boolean {
  return designNow() === 'v2';
}

/** The design in force: the board's `design` (own value, else the installation default), or the `?design=` test hook. NOTICEBOARD-STYLES-2300: also ink / sign. */
function designNow(): Design {
  const q = Q.get('design');
  if (q === 'v2' || q === 'classic' || isSkin(q)) return q as Design;
  return tv2Of(display(), 'design');
}

/** The V2 layout in force: the board's `board_layout` (own, else the installation's default layout), or the `?b2layout=` test hook. */
function v2Layout(): BoardLayout {
  const q = Q.get('b2layout') as BoardLayout | null;
  return q && BOARD_LAYOUTS.includes(q) ? q : tv2Of(display(), 'board_layout');
}

type V2Where = 'none' | 'panel' | 'strip' | 'slide';

/** Where the V2 bus area goes. The area is reserved whenever the screen shows bus times (also before the first digest and while the
 * data is unavailable: the "not available" message fills it); only an installation with the module off draws no area. Portrait: the panel. */
function v2Where(portrait: boolean): V2Where {
  const d = display();
  if (!transitOf(d).enabled) return 'none';
  const tv = transitView();
  if (tv && tv.state === 'off') return 'none';
  if (portrait) return 'panel';
  let lay = v2Layout();
  if (lay === 'slide' && d.mode === 'all') lay = 'strip'; // "all together" has no rotation
  return lay === 'side' ? 'panel' : lay;
}

function v2Ctx(): V2TransitCtx {
  return { lang: lang(), nowMs: transitNow(), next: tv2Of(display(), 'next_row') !== 'hide' };
}

function display(): Display {
  const d = (feed?.board.display ?? {}) as Display;
  if (!draftDisplay) return d;
  // TVOPT-295: a null in the draft = "follow the installation default", which the feed (the preview route) already resolved
  const draft = Object.fromEntries(Object.entries(draftDisplay).filter(([, v]) => v !== null && v !== undefined)) as Partial<Display>;
  return { ...d, ...draft, blocks: { ...d.blocks, ...(draft.blocks ?? {}) } } as Display;
}

function lang(): 'he' | 'en' {
  return display().lang === 'en' ? 'en' : 'he';
}

function clock(): Clock {
  return clockIn(feed?.board.tz || 'Asia/Jerusalem', nowDate());
}

function ic(n: string): string {
  return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
}

function timeStr(): string {
  return timeText(clock()).replace(':', '<i>:</i>');
}

function dateStr(): string {
  const d = nowDate();
  const tz = feed?.board.tz || 'Asia/Jerusalem';
  const loc = lang() === 'en' ? 'en-GB' : 'he-IL';
  try {
    const w = new Intl.DateTimeFormat(loc, { weekday: 'long', timeZone: tz }).format(d);
    const m = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(d);
    return w + ', ' + m;
  } catch {
    return d.toLocaleDateString();
  }
}

function hebDate(): string {
  // TV-FIT-2380: the browser's Hebrew calendar when it has one, else the computed date (a TV browser without it used to show no line)
  const h = hebrewDate(feed?.board.tz || 'Asia/Jerusalem', nowDate());
  const c = feed?.sun?.candles;
  return [h, c ? str(lang(), 'candles', { t: c }) : ''].filter(Boolean).join(' · ');
}

/** The two logos of a header / footer (CR-LOGOS295 section 3 P7). `dark` = this surface is dark (the night theme, the urgent take-over):
 * the administrator's dark-background choice decides which company file is drawn and on what (design/brand-choice.ts). The SmplWise logo
 * is the approved mockup artwork (design/sw-logo-art.ts): the light file's wordmark on a light surface, the dark file's on a dark one. */
function logos(dark: boolean): { co: string; sw: string } {
  const b = feed?.board.brand;
  const name = esc(b?.name || feed?.board.building || '');
  // TVOPT-295: the board's choice for the dark screen (night_logo) over the system logo setting
  const mode = nightLogoMode(nightLogoOf(display()), b?.dark_mode ?? 'invert', !!companySrc.dark, companyAlpha);
  const pick = hasCompany() ? chooseCompanyLogo({ light: companySrc.light || null, dark: companySrc.dark || null }, mode, dark) : null;
  const co = pick
    ? '<div class="lg company" data-tr="' + esc(pick.treatment) + '"><img alt="' + name + '" src="' + esc(pick.file) + '"></div>'
    : '<div class="lg company"><svg viewBox="0 0 280 64" aria-hidden="true"></svg></div>';
  return { co, sw: '<div class="lg product">' + swLogoSvg('horizontal', dark ? 'white' : 'brand', 'SmplWise') + '</div>' };
}

// ---------------------------------------------------------------- pieces (the mock-up's, driven by the feed)

const ICON_OF: Record<string, string> = { sun: 'sun', cloudsun: 'cloudsun', cloud: 'cloud', moon: 'moon' };

function clockHtml(): string {
  return '<div class="clock"><div class="t num" data-time>' + timeStr() + '</div><div class="d" data-date>' + esc(dateStr()) + '</div><div class="h" data-heb>' + tx(hebDate()) + '</div></div>';
}

function wxHtml(): string {
  const w = feed?.weather;
  if (!w) return '<div class="wx"></div>';
  const now = '<div class="now">' + ic(ICON_OF[w.now.condition] || 'cloud') + '<b class="num">' + num(w.now.t) + '°</b><span>' + esc(w.now.text) + '</span></div>';
  // TVOPT-295 weather_days: 0 = the forecast entries as before, 1 = today only (no row), 2..5 = one cell per day (as many as the source has)
  const n = weatherDaysOf(display());
  if (n === 1) return '<div class="wx" data-days="1">' + now + '</div>';
  if (n >= 2) {
    const days = (w.days ?? []).slice(0, n);
    return '<div class="wx" data-days="' + n + '">' + now + (days.length > 1 ? '<div class="hrs days">' + days.map((x, k) => '<div><span>' + esc(dayLabel(x.date, k === 0)) + '</span>' + ic(ICON_OF[x.condition] || 'cloud') +
      '<b class="num">' + num(x.t) + '°</b>' + (typeof x.lo === 'number' ? '<i class="lo num">' + num(x.lo) + '°</i>' : '') + '</div>').join('') + '</div>' : '') + '</div>';
  }
  return '<div class="wx">' + now + '<div class="hrs">' +
    w.hours.map((x) => '<div><span class="num">' + esc(x.at) + '</span>' + ic(ICON_OF[x.condition] || 'cloud') + '<b class="num">' + num(x.t) + '°</b></div>').join('') + '</div></div>';
}

/** The label of a forecast day: "היום" for today, else the short weekday of the board's language (the date is a local calendar day). */
function dayLabel(date: string, today: boolean): string {
  if (today) return str(lang(), 'today').replace(/^./, (c) => c.toUpperCase());
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return '';
  try {
    return new Intl.DateTimeFormat(lang() === 'en' ? 'en-GB' : 'he-IL', { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)));
  } catch {
    return date.slice(8) + '.' + date.slice(5, 7);
  }
}

function chipsHtml(): string {
  return '<div class="chips">' + (feed?.info ?? []).map((x) => '<span class="ch" data-look="' + esc(x.state) + '"><i></i><b>' + esc(x.label) + '</b>' + esc(x.text) + '</span>').join('') + '</div>';
}

function welcomeHtml(): string {
  return '<div class="welcome"><small>' + esc(str(lang(), 'welcome')) + '</small><b>' + esc(feed?.board.building || '') + '</b></div>';
}

function when(n: FeedNotice): string {
  return whenText(n, feed?.board.tz || 'Asia/Jerusalem', nowDate(), lang());
}

function slideHtml(x: Item, on: boolean): string {
  const s = x.slide as FeedSlide;
  const src = s.image ? slideSrc.get(s.image) : '';
  return '<article class="it promo' + (on ? ' on' : '') + '"><div class="pic">' + (src ? '<img alt="" src="' + esc(src) + '">' : ic('photo')) + '</div><h1>' + tx(s.title) + '</h1><p>' + tx(s.text) + '</p></article>';
}

function transitSlideHtml(on: boolean): string {
  const tv = transitView();
  if (cv.dataset.design === 'v2') return v2Slide(tv, v2Ctx(), on);
  if (!tv) return '<article class="it transit' + (on ? ' on' : '') + '"></article>';
  const html = slidePanel(tv, transitCtx(), '<div class="clk num" data-time>' + timeStr() + '</div>');
  return on ? html.replace('<article class="it transit"', '<article class="it transit on"') : html;
}

function itemHtml(x: Item, on: boolean): string {
  if (x.transit) return transitSlideHtml(on);
  if (x.slide) return slideHtml(x, on);
  const n = x.n;
  const look = SEV_LOOK[n.severity] || 'acc';
  const sev = sevLabel(lang(), n.severity);
  const meta = sev ? '<div class="meta"><span class="sev">' + esc(sev) + '</span>' + ic('calendar') + '<span>' + tx(when(n)) + '</span></div>' : '';
  const w = sev ? '' : '<div class="when">' + ic('calendar') + '<span>' + tx(when(n)) + '</span></div>';
  return '<article class="it ' + esc(look) + (on ? ' on' : '') + '" data-look="' + esc(look) + '">' + (look === 'alarm' ? '<div class="bar"></div>' : '') + meta + '<h1>' + tx(n.title) + '</h1><p>' + tx(n.body) + '</p>' + w + '</article>';
}

function cellHtml(x: Item, held: boolean): string {
  const n = x.n;
  const look = SEV_LOOK[n.severity] || 'acc';
  const sev = sevLabel(lang(), n.severity);
  return '<article class="cell ' + esc(look) + (held ? ' held' : '') + '">' + (sev ? '<div class="meta"><span class="sev">' + esc(sev) + '</span></div>' : '') + '<h2>' + tx(n.title) + '</h2><p>' + tx(n.body) + '</p><div class="when">' + ic('calendar') + '<span>' + tx(when(n)) + '</span></div></article>';
}

function dotsHtml(count: number, cur: number): string {
  return '<div class="dots" aria-hidden="true"><span class="pz">' + ic('pause') + esc(str(lang(), 'paused')) + '</span>' + (count > 1 ? Array.from({ length: count }, (_x, k) => '<span' + (k === cur ? ' class="on"' : '') + '></span>').join('') : '') + '</div>';
}

function tailHtml(): string {
  // TVNOTICE2-297 (owner 27.10): the idle board shows the clock and SmplWise as before; `both` adds the developer logo above the message
  const idle = idleLogoOf(display()) === 'both' && hasCompany() ? '<div class="idl">' + logos(currentTheme() === 'night').co + '</div>' : '';
  return '<div class="empty">' + idle + '<p>' + esc(str(lang(), 'empty')) + '</p><span>' + esc(feed?.board.building || '') + ' · ' + esc(str(lang(), 'niceDay')) + '</span></div><div class="gone"><p>' + esc(str(lang(), 'gone')) + '</p><span>' + esc(str(lang(), 'goneHint')) + '</span></div>';
}

interface State {
  i: number;
  list: Item[];
  left: number;
  page: number;
  plan: { per: number; cols: number; rows: number; pages: number };
  held: number;
  paused: boolean;
  userPaused: boolean;
  currentId: string;
}

const state: State = { i: 0, list: [], left: 0, page: 0, plan: { per: 1, cols: 1, rows: 1, pages: 1 }, held: -1, paused: false, userPaused: false, currentId: '' };

function stageHtml(): string {
  const d = display();
  const list = state.list;
  if (d.mode === 'all') {
    const plan = state.plan;
    const slice = list.slice(state.page * plan.per, state.page * plan.per + plan.per);
    return '<div class="stage all">' + slice.map((x, k) => cellHtml(x, state.page * plan.per + k === state.held)).join('') + dotsHtml(plan.pages, state.page) + tailHtml() + '</div>';
  }
  if (cv.dataset.design === 'v2') {
    // BOARDV2-297: the main notice without a card, a hairline, one card for the next notice (rotation and focus alike)
    return '<div class="stage b2stage"><div class="b2fst">' + list.map((x, k) => itemHtml(x, k === state.i)).join('') + dotsHtml(list.length, state.i) + '</div><i class="b2vr"></i><div class="others">' + othersHtml() + '</div>' + tailHtml() + '</div>';
  }
  if (d.mode === 'focus') {
    return '<div class="stage focus"><div class="fst">' + list.map((x, k) => itemHtml(x, k === state.i)).join('') + dotsHtml(list.length, state.i) + '</div><div class="vrule"></div><div class="others">' + othersHtml() + '</div>' + tailHtml() + '</div>';
  }
  return '<div class="stage">' + list.map((x, k) => itemHtml(x, k === state.i)).join('') + dotsHtml(list.length, state.i) + tailHtml() + '</div>';
}

function othersHtml(): string {
  const v2 = cv.dataset.design === 'v2';
  const max = v2 ? 1 : othersMax(spaceExtra(headerNow(), spaceOf(display())));
  // V2: the card shows the next notice in the rotation (never the bus slide)
  const rest = v2 ? [...state.list.slice(state.i + 1), ...state.list.slice(0, state.i)].filter((x) => !x.transit && !x.slide) : state.list.filter((_x, k) => k !== state.i);
  let h = rest.slice(0, max).map((x) => cellHtml(x, false)).join('');
  if (rest.length > max) h += '<div class="more">' + esc(str(lang(), 'more', { n: rest.length - max })) + '</div>';
  return h;
}

function tickerHtml(): string {
  const items = feed?.news ?? [];
  return '<div class="tk"><span class="lbl">' + ic('rss') + esc(str(lang(), 'news')) + '</span><div class="win"><div class="track">' +
    items.map((n) => tickerItemHtml(n, n.logo ? slideSrc.get(n.logo) || '' : '')).join('') + '</div></div></div>';
}

function updatedText(): string {
  const at = net.lastOk ? clockIn(feed?.board.tz || 'Asia/Jerusalem', FIXED || NOW_Q ? nowDate() : new Date(net.lastOk)) : clock();
  return timeText(at);
}

/** The logo layout in force: the board's setting, or the `?logos=` test hook. */
function layoutOf(): LogoLayout {
  const q = Q.get('logos');
  return q === 'a' || q === 'b' || q === 'c' ? q : logoLayoutOf(display());
}

/** The header in force: the board's setting, or the `?header=` test hook (TVOPT-295). */
function headerNow(): HeaderLayout {
  const q = Q.get('header');
  return (HEADERS as string[]).includes(q || '') ? (q as HeaderLayout) : headerOf(display());
}

/** TVOPT-295: the "updated" line - the full text, the time with the dot, or nothing while live (the stale / offline notes stay). */
function liveHtml(u: UpdatedLine, one = false): string {
  if (u === 'issues') return '';
  const t = '<span class="num" data-updated>' + updatedText() + '</span>';
  // TVNOTICE2-297: place = "updated · <place> <time>" (the approved preview, the default); full = "updated <time> · <board name>"
  const p = updatedLineParts(u === 'place' ? 'place' : 'full', { label: str(lang(), 'updated'), place: display().place || '', board: feed?.board.name || '' });
  const full = esc(p.before) + t + esc(p.after);
  // TVNOTICE-297: in the one-row header the line is capped and its words end in an ellipsis (a long name never widens the row).
  // TV-FIT-2380: only the words - the time always stays visible (the place wording puts it at the end of the line).
  const capped = u === 'place' ? '<span class="lt">' + esc(p.before) + '</span>' + t : esc(p.before) + t + (p.after ? '<span class="lt">' + esc(p.after) + '</span>' : '');
  return '<span class="live"><i></i>' + (u === 'time' ? t : one ? capped : full) + '</span>';
}

/** The network state notes and the "updated" line (the bottom row of the header as before, the header row of a / b). */
function statusHtml(u: UpdatedLine, sp: boolean): string {
  return '<span class="offline">' + ic('offline') + esc(str(lang(), 'offline')) + '</span>' + (sp ? '<span class="sp"></span>' : '') + '<span class="stale">' + ic('clock') +
    '<span data-stale>' + esc(str(lang(), 'staleFrom', { t: updatedText() })) + '</span></span>' + liveHtml(u, !sp);
}

function footerHtml(L: { co: string; sw: string }, withChips: boolean, lay: LogoLayout, tpl: number, u: UpdatedLine): string {
  // a: the v4 layout (template 2 carries the SmplWise mark in its header); b: both logos together at the end of the bottom row;
  // c: both logos are in the header, the bottom row says who runs the board
  const mark = lay === 'b' ? '<span class="lgs">' + L.co + L.sw + '</span>' : lay === 'c' ? '<span class="pwr">' + esc(str(lang(), 'poweredBy')) + '</span>' : tpl === 2 ? '' : L.sw;
  return '<footer class="ft">' + (withChips ? chipsHtml() : '') + statusHtml(u, true) + mark + '</footer>';
}

/** TVOPT-295: the one-row header. a = the company logo, a hairline and the greeting at the inline start, SmplWise and the status at
 * the end; b = the greeting centred, SmplWise over the status at the end. The logo layout setting (`logos`) applies to the header as
 * before (c) only. */
function oneRowHeader(L: { co: string; sw: string }, h: 'a' | 'b', u: UpdatedLine): string {
  // TVNOTICE-297: no place name = the greeting alone (no empty box beside it)
  const place = feed?.board.building || '';
  const welcome = '<div class="hw"><small>' + esc(str(lang(), 'welcome')) + '</small>' + (place ? '<b>' + esc(place) + '</b>' : '') + '</div>';
  const st = '<div class="hs">' + L.sw + '<span class="hst">' + statusHtml(u, false) + '</span></div>';
  return '<header class="hd one" data-h="' + h + '">' + L.co + (h === 'a' ? '<span class="hdv" aria-hidden="true"></span>' : '') + welcome + st + '</header>';
}

function bandHtml(u: FeedNotice | null): string {
  if (!u) return '<div class="band" role="alert"></div>';
  return '<div class="band" role="alert">' + ic('warning') + '<div class="bt"><b>' + tx(u.title) + '</b><span>' + tx(u.body.replace(/\n/g, ' ')) + '</span></div><span class="until">' + tx(when(u)) + '</span></div>';
}

// ---------------------------------------------------------------- render: one function for the TV and the Settings preview iframe

function portraitNow(): boolean {
  const o = display().layout;
  if (o === 'portrait') return true;
  if (o === 'landscape') return false;
  return innerHeight > innerWidth;
}

/** TV-FIT-2380: the chips behaviour in force (the board's `portrait_chips`, or the `?chips=` test hook). */
function chipFitNow(): ChipFit {
  return chipFitOf(display(), Q.get('chips'));
}

/** TV-FIT-2380: the safe-area (overscan) margin. The host (the canvas' frame) is inset by the margin on every side and the canvas fits
 * the host, so every design (classic, V2, the lobby styles, Ink / Sign) keeps its whole layout inside the area the TV really shows. */
function applySafe(): void {
  const pct = safeMarginOf(display(), Q.get('safe'));
  const r = safeInset(innerWidth || 1920, innerHeight || 1080, pct);
  host.style.inset = pct ? r.y + 'px ' + r.x + 'px' : '';
  if (pct) body.dataset.safe = String(pct);
  else delete body.dataset.safe;
}

/** TV-FIT-2380 (H7): the company logo sized by area. The factors go on the document root, so the classic canvas and the styles' root
 * (#nbk) both read them; an ordinary logo keeps factor 1 (nothing moves). */
function applyLogoArea(): void {
  const a = logoArea(hasCompany() ? companyRatio : 0);
  const st = root.style;
  if (a.h !== 1) st.setProperty('--coa', String(a.h));
  else st.removeProperty('--coa');
  if (a.w !== 1) st.setProperty('--cow', String(a.w));
  else st.removeProperty('--cow');
  root.dataset.coShape = a.shape;
}

function currentTheme(): 'day' | 'night' {
  if (forceTheme === 'day' || forceTheme === 'night') return forceTheme;
  return themeOf(display(), clock(), feed?.sun);
}

function render(): void {
  if (!feed) return;
  applySafe();
  applyLogoArea();
  const d = display();
  const notices = feed.notices;
  const theme = currentTheme();
  root.setAttribute('data-theme', theme);
  root.lang = lang();
  const portrait = portraitNow();
  const tpl = d.template;
  const L = logos(theme === 'night');
  const urgentNow = takeoverNotice(notices, d, nowDate().getTime());
  const design = designNow();
  if (isSkin(design)) {
    if (lobbyFonts(design)) renderSkin(design, theme, urgentNow);
    return;
  }
  leaveSkin();
  const band = bandNotice(notices, d);
  cv.classList.toggle('portrait', portrait);
  cv.dataset.chips = chipFitNow(); // TV-FIT-2380: the footer's chips - rows (portrait: always two rows) / drop
  cv.dataset.tpl = String(tpl);
  cv.dataset.mode = d.mode;
  cv.dataset.urgent = urgentNow ? 'full' : band ? 'band' : d.urgent;
  cv.dataset.net = netOf(net, Date.now());
  cv.dataset.photo = tpl === 2 && photoSrc ? '1' : '0';
  (cv.querySelector('.photo .img') as HTMLElement | null)?.style.setProperty('background-image', photoSrc ? 'url("' + photoSrc + '")' : 'none');
  const anyCritical = notices.some((n) => n.severity === 'critical');
  const dim = nightDim(d, clock(), anyCritical);
  cv.dataset.night = dim ? '1' : '0';
  cv.style.setProperty('--night-b', String(dimBrightness(d.night?.dim ?? 0.5)));
  const flags: Record<string, boolean> = {
    news: !!d.blocks.news && (feed.news?.length ?? 0) > 0,
    promo: !!d.blocks.promo && (feed.slides?.length ?? 0) > 0,
    info: (feed.info?.length ?? 0) > 0,
    weather: !!d.blocks.weather && !!feed.weather,
    clock: d.blocks.clock !== false,
    hebdate: d.blocks.hebdate !== false,
    company: hasCompany() && d.blocks.company_logo !== false,
    welcome: d.blocks.welcome !== false,
  };
  for (const k of Object.keys(flags)) cv.dataset[k] = flags[k] ? '1' : '0';
  cv.style.setProperty('--fs', ((SIZES[d.font_size] ?? SIZES.s) * (d.font_scale || 1)).toFixed(3));
  cv.dataset.size = d.font_size;
  cv.style.setProperty('--lg', String(LOGO_SCALE[feed.board.brand?.size ?? 'm'] ?? 1)); // the administrator's logo size scale
  const own = feed.board.brand?.company_size; // LOGOSIDE-295: the company logo's own scale (absent = it follows the general one)
  if (own && LOGO_SCALE[own]) cv.style.setProperty('--lgco', String(LOGO_SCALE[own]));
  else cv.style.removeProperty('--lgco');

  const v2 = v2On();
  cv.dataset.design = v2 ? 'v2' : 'classic';
  if (v2) {
    renderV2(d, portrait, L, band, flags);
    finishRender(urgentNow);
    return;
  }
  cv.classList.remove('v2p');
  delete cv.dataset.tron;

  // BUSTIMES-295: where the bus times go. `side` needs a side column (template 3 has none: it takes the strip); `slide` is a rotation slide
  // (the "all together" and "focus" modes have no rotation: the strip); an expired board has no slide (the rotation skips it).
  const scr = transitOf(d);
  const tv = transitView();
  let busMode: 'none' | 'side' | 'strip' | 'slide' = 'none';
  if (scr.enabled && hasPanel(tv)) {
    busMode = scr.layout;
    if (busMode === 'slide' && d.mode !== 'rotation') busMode = 'strip';
    if (busMode === 'side' && tpl === 3) busMode = 'strip';
    if (busMode === 'slide' && !slideWanted(tv)) busMode = 'none';
  }
  cv.dataset.bus = busMode;
  transitSig = busMode;
  transitKey = tkey(tv);
  const busCtx = transitCtx();
  const sideBus = busMode === 'side' && tv ? sidePanel(tv, busCtx) : '';
  const stripBus = busMode === 'strip' && tv ? '<div class="busrow">' + stripPanel(tv, busCtx) + '</div>' : '';

  const prevId = state.currentId;
  state.list = withTransit(withSlides(playlist(notices, d), feed.slides, d), busMode === 'slide', scr.dwell_s, d.rotate_s);
  cv.dataset.empty = state.list.length ? '0' : '1';
  state.held = heldIndex(state.list, d);
  state.plan = gridPlanExtra(state.list.length, !portrait && tpl !== 2, portrait, spaceExtra(headerNow(), spaceOf(d)));
  const keep = state.list.findIndex((x) => x.n.id === prevId);
  state.i = state.held >= 0 ? state.held : keep >= 0 ? keep : Math.min(state.i, Math.max(0, state.list.length - 1));
  state.page = state.held >= 0 ? Math.floor(state.held / state.plan.per) : Math.min(state.page, state.plan.pages - 1);
  state.left = state.list.length ? state.list[state.i].dwell : 0;
  state.currentId = state.list[state.i]?.n.id ?? '';
  state.paused = state.userPaused || state.held >= 0;
  cv.dataset.paused = state.paused ? '1' : '0';

  const lay = layoutOf();
  const hdr = headerNow();
  const upd = updatedOf(display());
  const one = hdr !== 'c';
  cv.dataset.header = hdr;
  cv.dataset.updated = upd;
  cv.dataset.idleLogo = idleLogoOf(d); // TVNOTICE2-297
  cv.dataset.space = one ? spaceOf(d) : 'none';
  cv.dataset.logos = one ? 'one' : lay; // the logo layout applies to the header as before only
  let h: string;
  if (one) {
    h = oneRowHeader(L, hdr, upd) + bandHtml(band);
  } else {
    const head = lay === 'b' ? '' : L.co + '<span class="mid"></span>' + (tpl === 2 || lay === 'c' ? L.sw : '');
    h = '<header class="hd">' + head + '</header>' + bandHtml(band);
  }
  const welcome = one ? '' : welcomeHtml(); // the one-row header carries the greeting
  if (tpl === 1) {
    h += '<main class="bd"><div class="side">' + welcome + clockHtml() + sideBus + wxHtml() + '</div><div class="vrule"></div>' + (portrait ? '<div class="rule"></div>' : '') + stageHtml() + '</main>';
  } else if (tpl === 2) {
    h += '<main class="bd"><div class="side">' + welcome + clockHtml() + sideBus + wxHtml() + '</div><section class="card">' + stageHtml() + chipsHtml() + '</section></main>';
  } else {
    h += '<main class="bd"><div class="top"><div class="name">' + (one ? '' : esc(feed.board.building || '')) + '<small>' + esc(d.place || '') + '</small></div>' + clockHtml() + '</div><div class="rule"></div>' + stageHtml() + '<div class="rule"></div><div class="bot">' + chipsHtml() + wxHtml() + '</div></main>';
  }
  // the one-row header has no bottom row of its own: only template 1's building chips keep one (the status moved up)
  h += stripBus + tickerHtml() + (one ? (tpl === 1 && flags.info ? '<footer class="ft">' + chipsHtml() + '</footer>' : '') : footerHtml(L, tpl === 1, lay, tpl, upd));
  pg.innerHTML = h;
  const grow = spaceGrow(hdr, spaceOf(d));
  const bd = pg.querySelector('.bd') as HTMLElement | null;
  if (bd && grow !== 1) bd.style.setProperty('--fs', ((SIZES[d.font_size] ?? SIZES.s) * (d.font_scale || 1) * grow).toFixed(3));
  applyGridVars();
  finishRender(urgentNow);
}

/** What every render ends with (classic and V2): the urgent take-over, the announcement, the saver, the canvas fit and the after-layout fits. */
function finishRender(urgentNow: FeedNotice | null): void {
  if (!feed) return;
  const D = logos(true);
  const u = urgentNow;
  take.innerHTML = u
    ? '<div class="top">' + D.co + '<span class="tclk num" data-time>' + timeStr() + '</span></div>' +
      '<div class="mid"><span class="tag">' + esc(str(lang(), 'urgent')) + '</span><h1>' + tx(u.title) + '</h1><p>' + tx(u.body) + '</p><div class="until">' + tx(when(u)) + '</div></div>' +
      '<div class="bot"><span>' + esc(feed.board.building || '') + ' · ' + esc(feed.board.name) + '</span>' + D.sw + '</div>'
    : '';
  renderAnn();
  applySaver();
  fitCanvas();
  layoutAfter();
}

// ---------------------------------------------------------------- BOARDV2-297: the V2 board's page

function v2ClockHtml(flags: Record<string, boolean>): string {
  const site = flags.welcome && feed?.board.building ? '<div class="site">' + esc(feed.board.building) + '</div>' : '';
  return '<div class="b2clock">' + site + '<div class="t num" data-time>' + timeStr() + '</div><div class="d" data-date>' + esc(dateStr()) + '</div>' +
    (flags.hebdate ? '<div class="h" data-heb>' + tx(hebDate()) + '</div>' : '') + '</div>';
}

/** The weather: always under the date (today only: the icon, the temperature and the condition). */
function v2WxHtml(): string {
  const w = feed?.weather;
  if (!w) return '';
  return '<div class="b2wx">' + ic(ICON_OF[w.now.condition] || 'cloud') + '<b class="num">' + num(w.now.t) + '°</b><span>' + esc(w.now.text) + '</span></div>';
}

/** The footer's start: the network notes and the "updated" line (the `updated` option: full = place · updated HH:MM, time, issues = nothing while live). */
function v2StatusHtml(u: UpdatedLine): string {
  const t = '<span class="num" data-updated>' + updatedText() + '</span>';
  const place = display().place || '';
  const live = u === 'issues' ? '' : '<span class="live"><i></i>' + (u === 'time' ? t : (place ? esc(place) + ' · ' : '') + esc(str(lang(), 'updated')) + ' ' + t) + '</span>';
  return '<span class="offline">' + ic('offline') + esc(str(lang(), 'offline')) + '</span><span class="stale">' + ic('clock') + '<span data-stale>' + esc(str(lang(), 'staleFrom', { t: updatedText() })) + '</span></span>' + live;
}

/** The tenant logo's height: the board's co_size, else (auto) the system logo setting's scale of the 96 px header (88 px portrait). */
function v2LogoHeight(portrait: boolean): string {
  const s = tv2Of(display(), 'co_size');
  // TV-FIT-2380 (H7): a tall crest grows by area, never past the largest box (xl): the header row stays the row it was
  const a = logoArea(hasCompany() ? companyRatio : 0).h;
  const grow = (px: number): string => (a === 1 ? px : Math.round(Math.min(Math.max(px, CO_SIZE_PX.xl * (portrait ? 88 / 96 : 1)), px * a))) + 'px';
  if (s !== 'auto') return grow(CO_SIZE_PX[s] * (portrait ? 88 / 96 : 1));
  const b = feed?.board.brand;
  const k = LOGO_SCALE[b?.company_size ?? b?.size ?? 'm'] ?? 1;
  return grow(Math.round((portrait ? 88 : 96) * k));
}

function renderV2(d: Display, portrait: boolean, L: { co: string; sw: string }, band: FeedNotice | null, flags: Record<string, boolean>): void {
  if (!feed) return;
  cv.classList.remove('portrait'); // no classic portrait rule applies to V2; the canvas size reads v2p (fitCanvas)
  cv.classList.toggle('v2p', portrait);
  cv.dataset.tpl = 'v2';
  cv.dataset.logos = 'v2';
  cv.dataset.header = 'v2';
  cv.dataset.space = 'none';
  cv.style.setProperty('--b2co', v2LogoHeight(portrait));
  const upd = updatedOf(d);
  cv.dataset.updated = upd;

  const where = v2Where(portrait);
  const tv = transitView();
  const scr = transitOf(d);
  cv.dataset.bus = where;
  transitSig = 'v2:' + where;
  transitKey = tkey(tv);
  const ctx = v2Ctx();

  const prevId = state.currentId;
  state.list = withTransit(withSlides(playlist(feed.notices, d), feed.slides, d), where === 'slide', scr.dwell_s, d.rotate_s);
  cv.dataset.empty = state.list.length ? '0' : '1';
  state.held = heldIndex(state.list, d);
  state.plan = gridPlanExtra(state.list.length, !portrait, portrait, false);
  const keep = state.list.findIndex((x) => x.n.id === prevId);
  state.i = state.held >= 0 ? state.held : keep >= 0 ? keep : Math.min(state.i, Math.max(0, state.list.length - 1));
  state.page = state.held >= 0 ? Math.floor(state.held / state.plan.per) : Math.min(state.page, state.plan.pages - 1);
  state.left = state.list.length ? state.list[state.i].dwell : 0;
  state.currentId = state.list[state.i]?.n.id ?? '';
  state.paused = state.userPaused || state.held >= 0;
  cv.dataset.paused = state.paused ? '1' : '0';
  cv.dataset.tron = state.list[state.i]?.transit ? '1' : '0';

  const clockH = v2ClockHtml(flags);
  const wx = flags.weather ? v2WxHtml() : '';
  const panel = where === 'panel' ? v2Panel(tv, ctx) : '';
  let body: string;
  if (portrait) {
    const order = tv2Of(d, 'portrait_order');
    body = '<main class="b2bd" data-l="portrait" data-order="' + order + '" data-bus="' + (panel ? '1' : '0') + '"><div class="b2irow">' + clockH + wx + '</div>' + panel + stageHtml() + '</main>';
  } else {
    const lay = v2Layout() === 'side' || where === 'panel' ? 'side' : where === 'strip' || (where === 'none' && v2Layout() === 'strip') ? 'strip' : 'slide';
    const info = '<div class="b2info">' + clockH + wx + panel + '</div><i class="b2vr"></i>';
    if (lay === 'strip') body = '<main class="b2bd" data-l="strip" data-bus="' + (where === 'strip' ? '1' : '0') + '"><div class="b2main">' + info + stageHtml() + '</div>' + (where === 'strip' ? v2Strip(tv, ctx) : '') + '</main>';
    else body = '<main class="b2bd" data-l="' + lay + '">' + info + stageHtml() + '</main>';
  }
  const ft = '<footer class="b2ft"><span class="b2st">' + v2StatusHtml(upd) + '</span><span class="b2pw">' + esc(str(lang(), 'poweredBy')) + '</span></footer>';
  pg.innerHTML = '<header class="b2hd">' + L.co + L.sw + '</header>' + bandHtml(band) + body + tickerHtml() + ft;
  applyGridVars();
}

// ---------------------------------------------------------------- NOTICEBOARD-STYLES-2300: the Ink and Sign styles (own root #nbk)

let skinBoard: SkinBoard | null = null;
let skinActive = false;

/**
 * CR-TV-FONTS-ESCAPE-2443 (code review 08:F04): the lobby fonts, one inlined style sheet per style family (scripts/notice_tv_fonts.py),
 * fetched only when a style of that family is about to be drawn - a board on another design downloads none of them (they were 490 KB of
 * every board's render-blocking style sheet). Still "a file the page's script reaches": Vite names the sheet in this chunk
 * ("assets/tv-fonts-*.css"), which is what the LAN listener's allow-list follows (services/notices/page.py). The style is drawn only once
 * its sheet is in, so its first frame uses the same faces as before (`font-display: block`, data: URLs); a sheet that fails to load does
 * not keep the board blank (the style draws with its fallback fonts).
 */
const LOBBY_FONTS = { hitech: () => import('./tv-fonts-hitech.css'), luxury: () => import('./tv-fonts-luxury.css') } as const;
const lobbyFontsIn = new Set<keyof typeof LOBBY_FONTS>();
const lobbyFontsAsked = new Set<keyof typeof LOBBY_FONTS>();

/** true = the style's fonts are in (or it needs none): draw now; false = asked for them, render() runs again when they are in. */
function lobbyFonts(skin: Skin): boolean {
  const fam = familyOf(skin);
  if (fam === 'station' || lobbyFontsIn.has(fam)) return true;
  if (!lobbyFontsAsked.has(fam)) {
    lobbyFontsAsked.add(fam);
    const done = (): void => {
      lobbyFontsIn.add(fam);
      render();
      if (document.fonts) void document.fonts.ready.then(() => (skinActive ? skinBoard?.refit() : undefined));
    };
    LOBBY_FONTS[fam]().then(done, done);
  }
  return false;
}

/** "Thursday · 29.10" for the header and the plates, the weekday and "29 October" for the idle face (the board's zone and language). */
function skinClock(): { t: string; d: string; wd: string; dm: string } {
  const at = nowDate();
  const tz = feed?.board.tz || 'Asia/Jerusalem';
  const loc = lang() === 'en' ? 'en-GB' : 'he-IL';
  let wd = '';
  let dm = '';
  let dd = '';
  try {
    wd = new Intl.DateTimeFormat(loc, { weekday: 'long', timeZone: tz }).format(at);
    dm = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', timeZone: tz }).format(at);
    dd = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', timeZone: tz }).format(at).replace('/', '.');
  } catch {
    dd = at.toLocaleDateString();
  }
  return { t: timeText(clock()), d: wd + ' · ' + dd, wd, dm };
}

/** The "updated" line of the footer: the board's `updated` option (place / full / time / issues) and the time of the last good poll. */
function skinLive(): SkinInput['live'] {
  const mode = updatedOf(display());
  const p = updatedLineParts(mode === 'full' ? 'full' : 'place', { label: str(lang(), 'updated'), place: display().place || '', board: feed?.board.name || '' });
  return { mode, before: p.before, after: p.after, time: updatedText() };
}

/** The announcement the overlay shows now (its end in the board's zone), or null. */
function skinAnn(): SkinInput['announcement'] {
  const a = feed?.announcement ?? null;
  if (!a || !visibleNow(a, nowDate().getTime())) return null;
  return { a, until: timeText(clockIn(feed?.board.tz || 'Asia/Jerusalem', new Date(a.until))) };
}

/** The tenant logo for the style's footer (and the idle board): as on the other designs, the administrator's dark-surface choice decides the file. */
function skinCompany(dark: boolean): string {
  if (!hasCompany() || display().blocks.company_logo === false) return '';
  const mode = nightLogoMode(nightLogoOf(display()), feed?.board.brand?.dark_mode ?? 'invert', !!companySrc.dark, companyAlpha);
  const pick = chooseCompanyLogo({ light: companySrc.light || null, dark: companySrc.dark || null }, mode, dark);
  if (!pick) return '';
  const name = esc(feed?.board.brand?.name || feed?.board.building || '');
  return '<span class="nb-co" data-co="' + esc(tv2Of(display(), 'co_size')) + '" data-tr="' + esc(pick.treatment) + '"><img alt="' + name + '" src="' + esc(pick.file) + '"></span>';
}

function leaveSkin(): void {
  if (!skinActive) return;
  skinActive = false;
  skinBoard?.hide();
  cv.hidden = false;
}

/** One render of Ink / Sign. The rotation is the product's (urgent first, then the rest, then the promo slides); the style has no bus-times slide,
 * no band (an urgent notice is first in the rotation and takes the screen in its first minute) and no "all together" / "focus" modes (the "Up next"
 * list replaces them). The engine keeps its own rotation timer, so a render with the same content does not restart it. */
function renderSkin(skin: Skin, theme: 'day' | 'night', urgentNow: FeedNotice | null): void {
  if (!feed) return;
  const d = display();
  if (!skinBoard) skinBoard = createSkinBoard(document.getElementById('nbk') as HTMLElement, { fixed: FIXED || !!NOW_Q, rot: Number(Q.get('nbrot')) || 0 });
  skinActive = true;
  cv.hidden = true;
  skinBoard.show();
  state.list = []; // the classic rotation stays idle behind the hidden canvas
  const dark = theme === 'night';
  const items = withSlides(playlist(feed.notices, { urgent: d.urgent === 'band' ? 'stage' : d.urgent, rotate_s: d.rotate_s }), feed.slides, { ...d, mode: 'rotation' });
  const dim = nightDim(d, clock(), feed.notices.some((n) => n.severity === 'critical'));
  // what tickClock compares to decide on a render: the urgent take-over, the late-night dim and the network state
  cv.dataset.urgent = urgentNow ? 'full' : d.urgent;
  cv.dataset.night = dim ? '1' : '0';
  cv.dataset.net = netOf(net, Date.now());
  const w = feed.weather;
  skinBoard.apply({
    skin,
    dark,
    lang: lang(),
    force: d.layout === 'portrait' || d.layout === 'landscape' ? d.layout : '',
    building: feed.board.building || feed.board.name || '',
    place: d.place || '',
    weather: d.blocks.weather && w ? { t: w.now.t, icon: w.now.condition, text: w.now.text, hours: (w.hours ?? []).slice(0, 5).map((x) => ({ at: x.at, t: x.t })) } : null,
    liveBg: tv2Of(d, 'live_bg'),
    urgentScreen: tv2Of(d, 'urgent_screen'),
    systemsStatus: tv2Of(d, 'systems_status'),
    sun: feed.sun,
    photo: photoSrc,
    photoNight: photoNightSrc,
    info: feed.info ?? [],
    news: d.blocks.news ? feed.news ?? [] : [],
    items,
    held: heldIndex(items, d),
    rotateS: d.rotate_s,
    whenOf: when,
    imgOf: (s) => (s.image ? slideSrc.get(s.image) || '' : ''),
    takeover: urgentNow,
    announcement: skinAnn(),
    net: netOf(net, Date.now()),
    live: skinLive(),
    clock: skinClock,
    company: skinCompany(dark),
    idleCompany: idleLogoOf(d) === 'both',
    drift: !!d.burn_in?.shift,
    chips: chipFitNow(),
    night: dim,
    nightB: dimBrightness(d.night?.dim ?? 0.5),
  });
}

// ---------------------------------------------------------------- ANNOUNCEB-295: a voice announcement addressed to this board

let annKey = '';

/** Draw (or clear) the announcement overlay from the feed; it hides itself when its time ends (`annSync`, every tick). */
function renderAnn(): void {
  const a = feed?.announcement ?? null;
  const key = overlayKey(a);
  if (key !== annKey) {
    annKey = key;
    // CR-TV-FONTS-ESCAPE-2443 (review 08:F05): the overlay prints the language into lang="..." as it is; a valid tag has no character esc() changes
    ann.innerHTML = a ? overlayHtml({ ...a, texts: a.texts.map((t) => ({ ...t, language: esc(t.language) as typeof t.language })) }, feed?.board.display.lang ?? 'he') : '';
  }
  annSync();
}

function annSync(): void {
  const a = feed?.announcement ?? null;
  const on = visibleNow(a, nowDate().getTime());
  if (skinActive) {
    skinBoard?.setAnnouncement(skinAnn());
    return;
  }
  const v = on ? (a?.critical ? 'crit' : '1') : '0';
  if (cv.dataset.ann !== v) cv.dataset.ann = v;
}

/** The grid of "all together": the mock-up wrote --cols / --rows in a style attribute; the CSP allows only the CSSOM. */
function applyGridVars(): void {
  const st = cv.querySelector('.stage.all') as HTMLElement | null;
  if (st) {
    st.style.setProperty('--cols', String(state.plan.cols));
    st.style.setProperty('--rows', String(state.plan.rows));
  }
}

// ---------------------------------------------------------------- the canvas: a fixed design size zoomed to the viewport

const useZoom = !!(window.CSS && CSS.supports && CSS.supports('zoom', '2'));
function fitCanvas(): void {
  const portrait = cv.classList.contains('portrait') || cv.classList.contains('v2p');
  const W0 = portrait ? 1080 : 1920;
  const H0 = portrait ? 1920 : 1080;
  // TV-FIT-2380: the host's box (the viewport less the safe-area margin), not the whole viewport
  const vw = host.clientWidth || innerWidth || W0;
  const vh = host.clientHeight || innerHeight || H0;
  const s = Math.min(vw / W0, vh / H0);
  let W = W0;
  let H = H0;
  const sameOrient = (vh > vw) === portrait;
  if (sameOrient) {
    W = Math.max(W0, Math.round(vw / s));
    H = Math.max(H0, Math.round(vh / s));
  }
  body.classList.toggle('box', !sameOrient);
  cv.style.inlineSize = W + 'px';
  cv.style.blockSize = H + 'px';
  if (useZoom) {
    cv.classList.remove('tf');
    cv.style.setProperty('zoom', String(s));
    cv.style.transform = '';
  } else {
    cv.classList.add('tf');
    cv.style.transform = 'translate(' + Math.round((vw - W * s) / 2) + 'px,' + Math.round((vh - H * s) / 2) + 'px) scale(' + s + ')';
  }
}

// ---------------------------------------------------------------- after layout: shrink-to-fit, the ticker's speed

function fit(el: HTMLElement | null, min: number): void {
  if (!el) return;
  el.style.setProperty('--k', '1');
  let k = 1;
  let i = 0;
  while (el.scrollHeight > el.clientHeight + 2 && k > min && i < 24) {
    k -= 0.04;
    el.style.setProperty('--k', k.toFixed(2));
    i++;
  }
}

function layoutAfter(): void {
  const side = cv.querySelector('.side') as HTMLElement | null;
  if (side) {
    side.classList.remove('c1', 'c2', 'c3');
    for (const c of ['c1', 'c2', 'c3']) if (side.scrollHeight > side.clientHeight + 1) side.classList.add(c);
  }
  fitFooter();
  cv.querySelectorAll<HTMLElement>('.stage .it:not(.transit)').forEach((c) => fit(c, 0.6));
  fitBus();
  cv.querySelectorAll<HTMLElement>('.stage .cell').forEach((c) => fit(c, 0.6));
  if (cv.dataset.urgent === 'full') fit(take.querySelector('.mid') as HTMLElement | null, 0.6);
  const win = cv.querySelector('.tk .win') as HTMLElement | null;
  const tr = cv.querySelector('.tk .track') as HTMLElement | null;
  if (win && tr && cv.dataset.news === '1') {
    const ww = win.clientWidth;
    const tw = tr.scrollWidth;
    const speed = NEWS_SPEED[display().news?.speed ?? 'normal'] || 120;
    tr.style.setProperty('--winw', ww + 'px');
    tr.style.setProperty('--dur', Math.max(20, Math.round((ww + tw) / speed)) + 's');
    // NOTICERSS-295: a source logo that decodes after this measure changes the track width: measure once more when it has loaded
    tr.querySelectorAll('img').forEach((im) => {
      if (!im.complete) im.addEventListener('load', () => tr.style.setProperty('--dur', Math.max(20, Math.round((ww + tr.scrollWidth) / speed)) + 's'), { once: true });
    });
  }
}

// ---------------------------------------------------------------- TV-FIT-2380: the footer's building chips never fall off

/** A chip the chips box cuts off (the box has a fixed height and hides what wraps past it). */
function chipCut(box: HTMLElement, ch: HTMLElement): boolean {
  if (ch.hidden) return false;
  // rectangles, not offsets: the chips box is not positioned, and both rectangles carry the canvas zoom alike
  const b = box.getBoundingClientRect();
  const c = ch.getBoundingClientRect();
  return c.bottom > b.bottom + 1 || c.top < b.top - 1 || c.left < b.left - 1 || c.right > b.right + 1;
}

/**
 * The bottom row's chips (template 1). `rows`: portrait always draws two rows (the chips over the status line, by CSS); landscape keeps
 * the one row while everything fits and turns to two rows (`.ft.two`) the moment a chip would be cut. `drop` (and, as the last resort, a
 * two-row footer that still cannot hold them): the healthy chips leave first, an alarm last - never simply the last chip.
 */
function fitFooter(): void {
  const ft = cv.querySelector<HTMLElement>('.pg > .ft');
  const box = ft?.querySelector<HTMLElement>('.chips');
  if (!ft || !box) return;
  const chips = [...box.querySelectorAll<HTMLElement>('.ch')];
  chips.forEach((c) => (c.hidden = false));
  ft.classList.remove('two');
  if (!box.getClientRects().length) return; // no chips drawn (offline, none configured)
  const anyCut = (): boolean => chips.some((c) => chipCut(box, c));
  if (!chips.length || !anyCut()) return;
  if (chipFitNow() === 'rows') {
    ft.classList.add('two');
    if (!anyCut()) return;
  }
  for (const i of dropOrder(chips.map((c) => c.dataset.look || 'ok'))) {
    if (!anyCut() || chips.filter((c) => !c.hidden).length <= 1) break;
    chips[i].hidden = true;
  }
}

// ---------------------------------------------------------------- BUSTIMES-295: bus times never scroll - shrink, then drop rows / cards

/** Fit the bus panels to the space they got: the rows scale down (--bk, to 0.6), then trailing rows go and "and N more" counts them; the strip's
 * cards go while they overflow. Same idea as `fit` for the notices: the content gives way, the page never scrolls. */
function fitBus(): void {
  cv.querySelectorAll<HTMLElement>('.bus, .b2bus').forEach((bus) => { // BOARDV2-297: the V2 bus areas give way the same way
    const rows = bus.querySelector<HTMLElement>('.rows');
    const cards = bus.querySelector<HTMLElement>('.cards:not(.msg)');
    const more = bus.querySelector<HTMLElement>('.bmore');
    const portraitGrid = cv.classList.contains('portrait') && !bus.classList.contains('b2bus');
    const over = (el: HTMLElement): boolean => el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2;
    const wide = (el: HTMLElement): boolean => (portraitGrid ? over(el) : el.scrollWidth > el.clientWidth + 2); // the strip's cards sit in one row
    // idempotent: every pass starts from the full list again (an earlier pass may have run before the layout had its final size)
    bus.querySelectorAll<HTMLElement>('[hidden]').forEach((e) => e.removeAttribute('hidden'));
    bus.querySelectorAll('.bcard.cmore').forEach((e) => e.remove());
    let hiddenN = 0;
    if (rows) {
      // 1. the rows as they are, scaled down to 0.8; 2. (side column) the welcome and the date make room; 3. the distance lines go; 4. smaller rows, then fewer rows
      const hasEst = !!rows.querySelector('.est');
      const shrink = (floor: number): boolean => {
        let k = 1;
        bus.style.setProperty('--bk', '1');
        for (let i = 0; i < 12 && over(rows) && k > floor; i++) {
          k -= 0.04;
          bus.style.setProperty('--bk', k.toFixed(2));
        }
        return !over(rows);
      };
      cv.classList.remove('busdense');
      let fits = shrink(hasEst ? 0.8 : 0.6);
      if (!fits && hasEst && bus.matches('[data-bus="side"]')) {
        cv.classList.add('busdense');
        fits = shrink(0.8);
      }
      if (!fits && hasEst) {
        cv.classList.remove('busdense');
        rows.querySelectorAll('.est').forEach((e) => e.setAttribute('hidden', ''));
        shrink(0.6);
      }
      const list = [...rows.children] as HTMLElement[];
      for (let i = list.length - 1; i > 0 && over(rows); i--) {
        list[i].setAttribute('hidden', '');
        hiddenN++;
      }
    }
    if (cards) {
      if (wide(cards)) cards.querySelectorAll('.est').forEach((e) => e.setAttribute('hidden', '')); // distance lines first, cards after
      const list = [...cards.children] as HTMLElement[];
      for (let i = list.length - 1; i > 0 && wide(cards); i--) {
        list[i].setAttribute('hidden', '');
        hiddenN++;
      }
      const total = Number(cards.dataset.total ?? list.length);
      if (hiddenN > 0 || total > list.length) {
        cards.insertAdjacentHTML('beforeend', '<div class="bcard cmore"><b></b></div>');
        const mc = cards.lastElementChild as HTMLElement;
        let shown = list.filter((e) => !e.hasAttribute('hidden')).length;
        while (wide(cards) && shown > 1) {
          list.filter((e) => !e.hasAttribute('hidden')).pop()?.setAttribute('hidden', '');
          shown--;
        }
        (mc.firstElementChild as HTMLElement).textContent = ts(lang(), 'more', { n: total - shown });
      }
    }
    if (more) {
      const base = Number(more.dataset.n || 0);
      more.textContent = hiddenN + base > 0 ? ts(lang(), 'more', { n: hiddenN + base }) : '';
    }
  });
}

/** The minute turned (or the state aged): redraw the bus panels in place. A change of WHERE they go (a slide appears, a panel is due) is a full render. */
function refreshTransit(): void {
  if (!feed || skinActive) return; // Ink / Sign draw no bus times
  const tv = transitView();
  const key = tkey(tv);
  if (key === transitKey) return;
  const d = display();
  const scr = transitOf(d);
  const v2 = cv.dataset.design === 'v2';
  let mode: string = scr.enabled && hasPanel(tv) ? scr.layout : 'none';
  if (mode === 'slide' && d.mode !== 'rotation') mode = 'strip';
  if (mode === 'side' && d.template === 3) mode = 'strip';
  if (mode === 'slide' && !slideWanted(tv)) mode = 'none';
  if (v2) mode = 'v2:' + v2Where(cv.classList.contains('v2p'));
  if (mode !== transitSig) {
    render();
    return;
  }
  transitKey = key;
  if (!v2 && !tv) return;
  const ctx = transitCtx();
  const swap = (sel: string, html: string): void => {
    const host = cv.querySelector(sel);
    if (!host) return;
    const t = document.createElement('div');
    t.innerHTML = html;
    const next = t.firstElementChild as HTMLElement | null;
    if (!next) return;
    if (host.classList.contains('on')) next.classList.add('on');
    host.replaceWith(next);
  };
  if (v2) {
    // BOARDV2-297: the same areas, redrawn in place (nothing around them moves)
    const c2 = v2Ctx();
    if (mode === 'v2:panel') swap('[data-b2bus="panel"]', v2Panel(tv, c2));
    else if (mode === 'v2:strip') swap('[data-b2bus="strip"]', v2Strip(tv, c2));
    else if (mode === 'v2:slide') swap('[data-b2bus="slide"]', v2Slide(tv, c2, false));
  } else if (!tv) return;
  else if (mode === 'side') swap('.bus[data-bus="side"]', sidePanel(tv, ctx));
  else if (mode === 'strip') swap('.bus[data-bus="strip"]', stripPanel(tv, ctx));
  else if (mode === 'slide') swap('.it.transit', slidePanel(tv, ctx, '<div class="clk num" data-time>' + timeStr() + '</div>'));
  fitBus();
}

// ---------------------------------------------------------------- the rotation: the timer tick, manual next / previous, pause

function showItem(i: number): void {
  if (!state.list.length) return;
  state.i = (i + state.list.length) % state.list.length;
  state.left = state.list[state.i].dwell;
  state.currentId = state.list[state.i].n.id;
  cv.querySelectorAll('.stage .it').forEach((c, k) => c.classList.toggle('on', k === state.i));
  cv.querySelectorAll('.stage .dots > span:not(.pz)').forEach((d, k) => d.classList.toggle('on', k === state.i));
  if (cv.dataset.design === 'v2') cv.dataset.tron = state.list[state.i]?.transit ? '1' : '0'; // BOARDV2-297: the bus slide takes the whole stage
  const others = cv.querySelector('.stage .others') as HTMLElement | null;
  if (others) {
    others.innerHTML = othersHtml();
    others.querySelectorAll<HTMLElement>('.cell').forEach((c) => fit(c, 0.6));
  }
}

function showPage(p: number): void {
  state.page = (p + state.plan.pages) % state.plan.pages;
  state.left = 2;
  const st = cv.querySelector('.stage.all');
  if (!st) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = stageHtml();
  st.replaceWith(wrap.firstChild as Node);
  applyGridVars();
  cv.querySelectorAll<HTMLElement>('.stage .cell').forEach((c) => fit(c, 0.6));
}

function move(dir: number): void {
  if (!state.list.length || cv.dataset.net === 'gone') return;
  if (display().mode === 'all') {
    if (state.plan.pages > 1) showPage(state.page + dir);
    return;
  }
  if (state.list.length > 1) showItem(state.i + dir);
}

function step(): void {
  if (state.paused) return;
  if (--state.left > 0) return;
  move(1);
}

function setPaused(p: boolean): void {
  state.paused = p;
  state.userPaused = p;
  cv.dataset.paused = p ? '1' : '0';
}

function command(cmd: string): void {
  if (skinActive && skinBoard) {
    // NOTICEBOARD-STYLES-2300: Ink / Sign own their rotation; a resume also drops the preview's hold (as on the other designs)
    const resume = cmd === 'play' || (cmd === 'toggle' && skinBoard.isPaused());
    if (resume && draftDisplay) draftDisplay = { ...draftDisplay, hold: '' };
    skinBoard.command(cmd);
    return;
  }
  if (cmd === 'next') move(1);
  else if (cmd === 'prev') move(-1);
  else if (cmd === 'pause') setPaused(true);
  else if (cmd === 'play') {
    state.held = -1;
    if (draftDisplay) draftDisplay = { ...draftDisplay, hold: '' };
    setPaused(false);
  } else if (cmd === 'toggle') {
    if (state.paused) command('play');
    else setPaused(true);
  }
}

addEventListener('keydown', (e) => {
  const c = remoteKey(e.key);
  if (c) {
    e.preventDefault();
    command(c);
  }
});

addEventListener('message', (e: MessageEvent) => {
  if (e.origin !== location.origin) return;
  const d = e.data as { smplwise?: string; cmd?: string; display?: Partial<Display>; theme?: string } | null;
  if (!d || d.smplwise !== 'tv') return;
  if (d.cmd) command(d.cmd);
  if (d.display && PREVIEW) {
    draftDisplay = d.display;
    void poll(true);
  }
});

// ---------------------------------------------------------------- the clock, the day / night switch, the drift

let lastThemeSwitch = 0;
function tickClock(): void {
  const t = timeStr();
  cv.querySelectorAll('[data-time]').forEach((e) => {
    if (e.innerHTML !== t) e.innerHTML = t;
  });
  const plain = timeText(clock());
  cv.querySelectorAll('[data-time-plain]').forEach((e) => {
    if (e.textContent !== plain) e.textContent = plain;
  });
  const dd = dateStr();
  cv.querySelectorAll('[data-date]').forEach((e) => {
    if (e.textContent !== dd) e.textContent = dd;
  });
  annSync();
  const st = cv.querySelector('[data-stale]');
  const before = cv.dataset.net;
  const now = netOf(net, Date.now());
  if (before !== now) {
    cv.dataset.net = now;
    if (st) st.textContent = str(lang(), 'staleFrom', { t: updatedText() });
  }
  if (!feed) return;
  if (skinActive) skinBoard?.tick({ clock: skinClock, net: now, live: skinLive() });
  refreshTransit();
  // the product debounces the automatic switch to one per 10 minutes so dusk never flickers
  const th = currentTheme();
  const dim = nightDim(display(), clock(), feed.notices.some((n) => n.severity === 'critical')) ? '1' : '0';
  const urgent = takeoverNotice(feed.notices, display(), nowDate().getTime()) ? 'full' : null;
  const urgentChanged = (urgent === 'full') !== (cv.dataset.urgent === 'full');
  if ((th !== root.getAttribute('data-theme') && Date.now() - lastThemeSwitch > 600_000) || dim !== cv.dataset.night || urgentChanged) {
    lastThemeSwitch = Date.now();
    render();
  }
}

let ph = 0;
function drift(): void {
  if (!display().burn_in?.shift || activeSaver() === 'cycle') {
    // `cycle` moves the whole canvas by its own CSS orbit; a board without the drift stays put
    shift.style.transform = '';
    take.style.transform = '';
    return;
  }
  ph = (ph + 1) % DRIFT.length;
  shift.style.transform = 'translate(' + DRIFT[ph][0] + 'px,' + DRIFT[ph][1] + 'px)';
  take.style.transform = shift.style.transform;
}

// ---------------------------------------------------------------- the screen saver (mock-up v4 + saver: the `#saver` layer over the canvas)

/** The saver in force: the board's setting, or the `?saver=` test hook. */
function activeSaver(): Saver {
  const q = Q.get('saver');
  return q && (SAVERS as string[]).includes(q) ? (q as Saver) : saverOf(display());
}

let svMode: Saver = 'off';
let svRunTimer = 0;
let svMoveTimer = 0;
let svSpot = 0;

function svRun(el: HTMLElement): void {
  el.dataset.run = '0';
  void el.offsetWidth; // restart the CSS animation
  el.dataset.run = '1';
}

function svMove(): void {
  const c = document.querySelector('#saver .svc') as HTMLElement | null;
  if (!c) return;
  c.style.left = AMBIENT_SPOTS[svSpot][0] + '%';
  c.style.top = AMBIENT_SPOTS[svSpot][1] + '%';
  svSpot = (svSpot + 1) % AMBIENT_SPOTS.length;
}

/** Builds / removes the saver layer when the mode changes. The layer survives the re-renders of the same mode, so its animation never restarts. */
function applySaver(): void {
  const m = activeSaver();
  cv.dataset.saver = m;
  if (m === svMode && (m === 'off' || document.getElementById('saver'))) return;
  clearInterval(svRunTimer);
  clearInterval(svMoveTimer);
  document.getElementById('saver')?.remove();
  svMode = m;
  if (m === 'off') return;
  cv.insertAdjacentHTML('beforeend', '<div id="saver" data-m="' + m + '" aria-hidden="true"><div class="svc"><div class="svt num" data-time-plain>' + esc(timeText(clock())) + '</div><div class="svd" data-date>' + esc(dateStr()) + '</div></div></div>');
  const el = document.getElementById('saver') as HTMLElement;
  if (m === 'cycle' && !FIXED && !NOW_Q) {
    window.setTimeout(() => svRun(el), 1500);
    svRunTimer = window.setInterval(() => svRun(el), CYCLE_WASH_MS);
  }
  if (m === 'ambient') {
    svSpot = 0;
    svMove();
    if (!FIXED && !NOW_Q) svMoveTimer = window.setInterval(svMove, 30_000);
  }
}

// ---------------------------------------------------------------- the feed

async function loadCompanyLogo(variant: 'light' | 'dark', url: string | undefined): Promise<void> {
  if (!url) {
    if (companySrc[variant]) URL.revokeObjectURL(companySrc[variant]);
    companySrc[variant] = '';
    companyUrl[variant] = '';
    if (variant === 'light') {
      companyAlpha = false;
      companyRatio = 0;
    }
    return;
  }
  if (url === companyUrl[variant] && companySrc[variant]) return;
  try {
    const r = await fetch(new URL(url, document.baseURI).toString(), { headers: PREVIEW ? {} : { 'X-Board-Token': TOKEN }, credentials: PREVIEW ? 'same-origin' : 'omit', cache: 'no-store' });
    if (!r.ok) return;
    const blob = await r.blob();
    if (companySrc[variant]) URL.revokeObjectURL(companySrc[variant]);
    companySrc[variant] = URL.createObjectURL(blob);
    companyUrl[variant] = url;
    if (variant === 'light') {
      companyAlpha = await transparentEdge(companySrc.light);
      companyRatio = await imageRatio(companySrc.light);
    }
  } catch {
    /* the logo is optional: the header keeps its place */
  }
}

/** TV-FIT-2380 (H7): width / height of a logo file (an SVG without a size reads its viewBox through the decoded image); 0 when unknown. */
async function imageRatio(src: string): Promise<number> {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 0;
  } catch {
    return 0;
  }
}

/** TVOPT-295: does the logo have a transparent background? Its border pixels are read on a small canvas (the file is a same-origin
 * blob, so the canvas is readable); a quarter of the border at least partly transparent counts. Any failure reads as opaque (the plate). */
async function transparentEdge(src: string): Promise<boolean> {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w = 64;
    const h = Math.max(8, Math.min(64, Math.round((w * (img.naturalHeight || 32)) / (img.naturalWidth || 64))));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    if (!x) return false;
    x.drawImage(img, 0, 0, w, h);
    const px = x.getImageData(0, 0, w, h).data;
    let edge = 0;
    let clear = 0;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        if (yy !== 0 && yy !== h - 1 && xx !== 0 && xx !== w - 1) continue;
        edge++;
        if (px[(yy * w + xx) * 4 + 3] < 250) clear++;
      }
    }
    return edge > 0 && clear / edge >= 0.25;
  } catch {
    return false;
  }
}

/** NOTICESLIDES-295: fetch what the feed names (slide pictures, the building photo) once per URL; a URL the feed dropped is released. */
async function fetchBlob(url: string): Promise<string> {
  try {
    const r = await fetch(new URL(url, document.baseURI).toString(), { headers: PREVIEW ? {} : { 'X-Board-Token': TOKEN }, credentials: PREVIEW ? 'same-origin' : 'omit', cache: 'no-store' });
    return r.ok ? URL.createObjectURL(await r.blob()) : '';
  } catch {
    return ''; // a picture is optional: the placeholder stays
  }
}

async function loadMedia(doc: Feed): Promise<void> {
  // slide pictures and (NOTICERSS-295) the news sources' logos: both are read with the board token, once per URL
  const want = new Set([...(doc.slides ?? []).map((s) => s.image), ...(doc.news ?? []).map((n) => n.logo)].filter((u): u is string => !!u));
  for (const [url, blob] of slideSrc) {
    if (!want.has(url)) {
      URL.revokeObjectURL(blob);
      slideSrc.delete(url);
    }
  }
  await Promise.all([...want].filter((u) => !slideSrc.has(u)).map(async (u) => {
    const blob = await fetchBlob(u);
    if (blob) slideSrc.set(u, blob);
  }));
  const photo = doc.board.display?.photo || '';
  if (photo !== photoUrl || (photo && !photoSrc)) {
    if (photoSrc) URL.revokeObjectURL(photoSrc);
    photoSrc = photo ? await fetchBlob(photo) : '';
    photoUrl = photo;
  }
  const night = doc.board.display?.photo_night || '';
  if (night !== photoNightUrl || (night && !photoNightSrc)) {
    if (photoNightSrc) URL.revokeObjectURL(photoNightSrc);
    photoNightSrc = night ? await fetchBlob(night) : '';
    photoNightUrl = night;
  }
}

/** BUSTIMES-295: the bus-times digest of this board (the server's cache, never the third party). A failed read keeps the last digest: it ages on the stopwatch. */
let transitTimer = 0;
/** FIX-UTIL3-2571 (review CU3-07): failed digest reads in a row (non-200 or a network error); the next fetch backs off, never stops. */
let transitFails = 0;

/** The next fetch of the digest: every `refresh_s` seconds (the server's choice for this screen, 10-120). It reads our server's cache only. */
function scheduleTransit(): void {
  clearTimeout(transitTimer);
  transitTimer = 0;
  if (FIXED || NOW_Q || !transitOf(display()).enabled) return;
  transitTimer = window.setTimeout(() => {
    transitTimer = 0;
    void pollTransit().then(() => refreshTransit());
  }, transitRetryMs(transit, transitFails));
}

/** The feed poll asks for a digest only when its own timer is not running (the timer is the cadence, not the feed poll). */
function ensureTransit(): Promise<void> {
  return transitTimer ? Promise.resolve() : pollTransit();
}

async function pollTransit(): Promise<void> {
  clearTimeout(transitTimer);
  transitTimer = 0;
  if (!transitOf(display()).enabled) {
    transit = null;
    return;
  }
  if (!PREVIEW && (!SLUG || !TOKEN)) return;
  try {
    let r: Response;
    if (PREVIEW) {
      r = await fetch(API + 'notices/boards/' + encodeURIComponent(PREVIEW) + '/transit', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display: draftDisplay ?? null }),
      });
    } else {
      r = await fetch(API + 'notices/display/' + encodeURIComponent(SLUG) + '/transit', { headers: { 'X-Board-Token': TOKEN }, credentials: 'omit', cache: 'no-store' });
    }
    if (r.status !== 200) {
      transitFails += 1; // CU3-07: a 404 / 429 / 5xx keeps the chain alive (backed off); the last digest stays and ages
      return;
    }
    const doc = (await r.json()) as TransitDigest;
    transit = doc;
    transitRecv = Date.now();
    transitFails = 0;
    const server = Date.parse(doc.now ?? '');
    transitOffset = Number.isFinite(server) ? server - Date.now() : 0;
  } catch {
    transitFails += 1; /* the last digest stays and ages */
  } finally {
    scheduleTransit(); // CU3-07: every outcome schedules the next read (before, an early return ended the chain)
  }
}

let rotTimer = 0;
function restartRotation(): void {
  clearInterval(rotTimer);
  if (FIXED || NOW_Q) return;
  rotTimer = window.setInterval(step, Math.max(6, Math.min(60, display().rotate_s || 12)) * 1000);
}

async function poll(force = false): Promise<void> {
  let status = 0; // CU2-11: a gone board is still probed (slowly, see nextPollMs), never abandoned

  let doc: Feed | null = null;
  try {
    let r: Response;
    if (PREVIEW) {
      r = await fetch(API + 'notices/boards/' + encodeURIComponent(PREVIEW) + '/preview', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display: draftDisplay ?? null }),
      });
    } else {
      if (!SLUG || !TOKEN) {
        status = 404;
        throw new Error('no link');
      }
      const h: Record<string, string> = { 'X-Board-Token': TOKEN };
      if (etag && !force) h['If-None-Match'] = etag;
      r = await fetch(API + 'notices/display/' + encodeURIComponent(SLUG), { headers: h, credentials: 'omit', cache: 'no-store' });
    }
    status = r.status;
    if (r.status === 200) {
      doc = (await r.json()) as Feed;
      etag = r.headers.get('ETag') || '';
    }
  } catch {
    if (!status) status = 0;
  }
  const wasNet = netOf(net, Date.now());
  net = onPoll(net, status, Date.now());
  if (doc) {
    const changed = !feed || feed.board.version !== doc.board.version || force || PREVIEW;
    const rotate = !feed || feed.board.display.rotate_s !== doc.board.display.rotate_s;
    feed = doc;
    if (doc.control && doc.control.seq !== lastControl) {
      if (lastControl >= 0) command(doc.control.cmd);
      lastControl = doc.control.seq;
    } else if (!doc.control && lastControl < 0) {
      lastControl = 0;
    }
    await Promise.all([loadCompanyLogo('light', doc.board.logos?.company), loadCompanyLogo('dark', doc.board.logos?.company_dark), loadMedia(doc), ensureTransit()]);
    if (changed) render();
    else refreshTransit();
    if (rotate) restartRotation();
  } else if (net.gone && !feed) {
    feed = emptyFeed();
    render();
  } else if (netOf(net, Date.now()) !== wasNet) {
    if (!feed) feed = emptyFeed();
    render();
  }
}

function emptyFeed(): Feed {
  return {
    board: { name: '', slug: SLUG, version: 0, building: '', tz: 'Asia/Jerusalem', logos: {}, display: {
      template: 1, lang: 'he', theme: 'auto', day_hours: '', layout: 'auto', urgent: 'stage', mode: 'rotation', rotate_s: 12, hold: '', font_size: 's', font_scale: 1, place: '',
      blocks: { clock: true, hebdate: true, welcome: true, weather: false, info: [], promo: false, news: false, company_logo: false },
      weather: { hours: 5 }, news: { feeds: [], speed: 'normal' }, night: { enabled: true, from: '23:00', to: '06:00', dim: 0.5 }, burn_in: { shift: true }, saver: 'off', logos: 'a',
      header: 'c', updated: 'place', space: 'bigger', night_logo: 'auto', weather_days: 0, idle_logo: 'sw',
    } },
    now: new Date().toISOString(),
    notices: [],
  };
}

// test / preview hook: the theme override of the Settings preview (`?theme=day|night`)
forceTheme = Q.get('theme') === 'day' || Q.get('theme') === 'night' ? (Q.get('theme') as string) : '';

let rt = 0;
addEventListener('resize', () => {
  clearTimeout(rt);
  rt = window.setTimeout(render, 120);
});

void poll(true).then(() => {
  if (document.fonts && document.fonts.ready !== undefined) void document.fonts.ready.then(() => (skinActive ? skinBoard?.refit() : layoutAfter()));
  restartRotation();
});
if (!FIXED && !NOW_Q) {
  // the board asks every 30 s, or every `announce_poll_s` seconds while it is an announcement screen (an announcement is not worth waiting half a minute for)
  const pollLoop = (): void => {
    window.setTimeout(() => void poll().finally(pollLoop), nextPollMs(net, pollMs(feed?.board.announce_poll_s, POLL_MS)));
  };
  pollLoop();
  setInterval(tickClock, 5000);
  setInterval(annSync, 1000);
  setInterval(drift, DRIFT_MS);
}
