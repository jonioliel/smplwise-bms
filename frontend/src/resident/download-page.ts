/**
 * TENANTS-LINK-2690: the download page of the residents' app - the page behind the link the management sends and prints
 * (`https://<site>/<gate prefix>/d#<building link>`; docs/changes/CR-TENANTS-2690.md 10.3, docs/security/TENANTS_RESIDENT_GATE.md
 * section 9, T15). It belongs to the residents' bundle (row PAGE's frame mounts it on the path `/d`): it imports nothing of the
 * operator application, uses plain DOM (text only - never HTML from a value) and one constructable style sheet (no inline style or
 * script: the gate's strict content security policy holds).
 *
 * The building link sits in the address FRAGMENT: it reaches no server log; the page sends it in the `X-Gate-Building` header.
 *  - Android: one large download button (the file address of the gate's release offer - a short-lived value, not the link), the
 *    version, the size and the SHA-256, three honest one-time steps, and "open the app", which hands the building link to the app;
 *  - iPhone / iPad: the building's name, a mild hint to add the page to the home screen, and one key that continues to the
 *    residents' page in the browser (the same link);
 *  - anything else (a computer): open the link on the phone, or continue in this browser.
 * No resident name, apartment or number is ever on this page; a link alone opens nothing (CR 10.3).
 */
import { publicFetch, type PublicFetch } from './api';
import { registerEntryPage } from './registry';
import { fill, isPackLang, loadPack, localeOf, pick, RTL, spoken, type Lang } from './text';

// TENANTS-RESIDENT-LANG-AR-RU-2750: the page's four languages; Arabic or Russian only when the resident picked it on this device (the
// entry slot's language), else the page's own rule below (the browser's he / en, then the building's)
export type { Lang };
export type Platform = 'android' | 'ios' | 'other';

/** The app's hand-off address (row ANDROID registers it): the scheme and the package of the residents' app. */
const APP_SCHEME = 'smplwise-resident';
export const APP_PACKAGE = 'com.smplwise.resident';
/** The gate's building link: 24 bytes as base64url (32 characters). */
const LINK_SHAPE = /^[A-Za-z0-9_-]{32}$/;

export interface Offer {
  available: true;
  version_code: number;
  version_name: string;
  size: number;
  sha256: string;
  filename: string;
  file: string;
}

/** The page's words, each key with its Hebrew and English side by side (RELEASE-2690-TRAIN: the page's pair rule, unit-resident-2690). */
const TEXT = {
  // the app's name, in English in both languages (owner answer Q61, TENANTS-ANSWERS-A-2690)
  title: { he: 'SmplWise Resident', en: 'SmplWise Resident' },
  loading: { he: 'טוען…', en: 'Loading…' },
  bad_link: { he: 'הקישור לא שלם. בקשו מההנהלה קישור חדש.', en: 'The link is incomplete. Ask the management for a new link.' },
  dead_link: { he: 'הקישור הזה כבר לא בתוקף. בקשו מההנהלה את הקישור החדש של הבניין.', en: "This link is no longer valid. Ask the management for the building's new link." },
  failed: { he: 'הדף לא נטען. בדקו את החיבור ונסו שוב.', en: 'The page did not load. Check the connection and try again.' },
  retry: { he: 'לנסות שוב', en: 'Try again' },
  download: { he: 'הורדת האפליקציה', en: 'Download the app' },
  version: { he: 'גרסה {v} · {size}', en: 'Version {v} · {size}' },
  fingerprint: { he: 'טביעת אצבע (SHA-256) לבדיקה:', en: 'Fingerprint (SHA-256) for checking:' },
  steps_title: { he: 'התקנה בפעם הראשונה', en: 'Installing the first time' },
  step1: { he: 'לוחצים "הורדת האפליקציה". הדפדפן עשוי להזהיר שקובץ מסוג זה עלול להזיק - בוחרים "הורדה בכל זאת".', en: 'Press "Download the app". The browser may warn that this type of file can harm your device - choose "Download anyway".' },
  step2: { he: 'פותחים את הקובץ שירד. בפעם הראשונה הטלפון מבקש לאשר התקנה מהדפדפן: נכנסים להגדרות, מפעילים "אישור ממקור זה" וחוזרים. זה נעשה פעם אחת בלבד.', en: 'Open the downloaded file. The first time, the phone asks to allow installing from the browser: open the settings, turn on "Allow from this source" and come back. This is done only once.' },
  step3: { he: 'לוחצים "התקנה". אם Google Play Protect מציע לסרוק את האפליקציה, אפשר לאשר את הסריקה ואז להתקין. בסוף חוזרים לכאן ולוחצים "פתיחת האפליקציה".', en: 'Press "Install". If Google Play Protect offers to scan the app, you may allow the scan and then install. Then come back here and press "Open the app".' },
  honest: { he: 'הטלפון מזהיר כי האפליקציה מותקנת מהאתר של הבניין ולא מחנות Google Play. זה צפוי. הקישור מגיע רק מההנהלה: בהודעת וואטסאפ מהמספר של הבניין, או בדף מודפס שכתובת האתר כתובה בו מתחת לקוד. בדקו שהכתובת בדפדפן היא {site}. קישור שהגיע ממקום אחר, אל תתקינו.', en: "The phone warns because the app is installed from the building's site and not from the Google Play store. This is expected. The link comes only from the management: in a WhatsApp message from the building's number, or on a printed sheet with the site's address under the code. Check that the address in the browser is {site}. Do not install from a link that came from anywhere else." },
  open_app: { he: 'פתיחת האפליקציה', en: 'Open the app' },
  in_browser: { he: 'להמשיך בדפדפן במקום זאת', en: 'Continue in the browser instead' },
  no_app: { he: 'האפליקציה עוד לא זמינה להורדה באתר הזה. אפשר להשתמש באותו שירות בדפדפן.', en: 'The app is not available for download on this site yet. The same service works in the browser.' },
  slow_down: { he: 'נסו שוב בעוד רגע.', en: 'Try again in a moment.' },
  continue: { he: 'המשך לדף הבניין', en: "Continue to the building's page" },
  ios_hint: { he: 'באייפון הדף נפתח בדפדפן. כדי לחזור אליו בלחיצה, אפשר להוסיף אותו למסך הבית: לחצן השיתוף ואז "הוספה למסך הבית".', en: 'On an iPhone the page opens in the browser. To come back with one tap, add it to the home screen: the share button, then "Add to Home Screen".' },
  other_hint: { he: 'פתחו את הקישור הזה בטלפון: באנדרואיד מתקינים את האפליקציה, באייפון הדף נפתח בדפדפן.', en: 'Open this link on your phone: on Android you install the app, on an iPhone the page opens in the browser.' },
  mb: { he: 'מ״ב', en: 'MB' },
  sign_in: { he: 'בכניסה מקלידים את מספר הטלפון ומקבלים קוד חד־פעמי בוואטסאפ. אף אחד לא יבקש מכם את הקוד.', en: 'To sign in you type your phone number and get a one-time code on WhatsApp. Nobody will ever ask you for it.' },
} as const;

type TextKey = keyof typeof TEXT;
export const TEXT_KEYS = Object.keys(TEXT) as TextKey[];

export function text(lang: Lang, key: TextKey, vars: Record<string, string | number> = {}): string {
  return fill(pick(lang, TEXT[key]), vars);
}

export function textTable(lang: Lang): Record<TextKey, string> {
  return Object.fromEntries(TEXT_KEYS.map((k) => [k, pick(lang, TEXT[k])])) as Record<TextKey, string>;
}

/** The phone, from what the browser says about itself. An iPad that says "Macintosh" is told apart by its touch points. */
export function detectPlatform(userAgent: string, maxTouchPoints = 0): Platform {
  const ua = userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) return 'ios';
  return 'other';
}

export function chooseLang(browserLang: string | undefined, buildingLang: string | undefined): 'he' | 'en' {
  const b = (browserLang || '').toLowerCase();
  if (b.startsWith('he') || b.startsWith('iw')) return 'he';
  if (b.startsWith('en')) return 'en';
  return buildingLang === 'en' ? 'en' : 'he';
}

/** The building link of the address fragment, or null when it is not the gate's shape. */
export function linkFromHash(hash: string): string | null {
  const v = (hash || '').replace(/^#/, '');
  return LINK_SHAPE.test(v) ? v : null;
}

/** The gate's root on this site, from the page's own path: `/<prefix>/d` -> `/<prefix>`. */
export function gateBase(pathname: string): string {
  const p = (pathname || '/').replace(/\/+$/, '');
  return p.endsWith('/d') ? p.slice(0, -2) : p;
}

/** The residents' page of the building in the browser (the same link, in the fragment). */
export function residentsPageUrl(base: string, link: string): string {
  return `${base}/#${link}`;
}

/** "Open the app": an Android intent address that hands the site and the building link to the residents' app; without the app, the
 * browser comes back to this page. Everything rides in the address fragment, so no server sees the link. */
export function handoffUrl(origin: string, base: string, link: string): string {
  const site = `${origin}${base}`;
  const back = `${origin}${base}/d#${link}`;
  return `intent://open#Intent;scheme=${APP_SCHEME};package=${APP_PACKAGE};S.site=${encodeURIComponent(site)};S.building=${link};`
    + `S.browser_fallback_url=${encodeURIComponent(back)};end`;
}

/** The release offer as the page may use it, or null (nothing offered, or a shape the page does not trust). */
export function offerOf(body: unknown, base: string): Offer | null {
  if (!body || typeof body !== 'object') return null;
  const o = body as Record<string, unknown>;
  if (o.available !== true) return null;
  const ok = Number.isInteger(o.version_code) && (o.version_code as number) > 0
    && typeof o.version_name === 'string' && /^[0-9A-Za-z][0-9A-Za-z._+-]{0,31}$/.test(o.version_name)
    && Number.isInteger(o.size) && (o.size as number) > 0
    && typeof o.sha256 === 'string' && /^[0-9a-f]{64}$/.test(o.sha256)
    && typeof o.filename === 'string' && /^[A-Za-z0-9._-]{1,80}\.apk$/.test(o.filename)
    && typeof o.file === 'string' && o.file.startsWith(`${base}/app/file/`) && /^[A-Za-z0-9_/-]+$/.test(o.file);
  return ok ? (o as unknown as Offer) : null;
}

export function sizeText(bytes: number, lang: Lang): string {
  const mb = bytes / (1024 * 1024);
  let n: string;
  try {
    n = new Intl.NumberFormat(localeOf(lang), { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false }).format(mb);
  } catch {
    n = mb.toFixed(1);
  }
  return `${n} ${text(lang, 'mb')}`;
}

// ---------------------------------------------------------------- the page

interface DownloadEnv {
  location: { origin: string; pathname: string; hash: string };
  navigator: { userAgent: string; maxTouchPoints?: number; language?: string };
  /** every request of the page: api.ts's public door (no cookie of the site goes with it) */
  request: PublicFetch;
  /** where the page sets its language and direction (the document element) */
  root?: HTMLElement;
  /** the clock (tests) */
  now?: () => number;
  /** the language the resident picked on this device, when it is one of the packs' (Arabic, Russian); else the page's own rule */
  picked?: Lang | null;
}

/** A file address lives 30 minutes on the gate and serves a few fetches (gate_download TICKET_TTL_S, FETCHES_PER_TICKET): the page asks
 * for a fresh offer well before that, when it comes back into view after that time, and a moment after each press (security review L5). */
export const OFFER_REFRESH_MS = 20 * 60 * 1000;
const AFTER_PRESS_MS = 3000;

export function offerStale(offeredAt: number, now: number): boolean {
  return now - offeredAt >= OFFER_REFRESH_MS;
}

/** RELEASE-2690-TRAIN (the lead's extension of the approved "slow down" change): before the page follows the file address it asks the
 * gate with HEAD, which counts nothing there (no download slot, no use of the address, no hour budget - a GET with a Range would be a
 * 206 that counts). "slow" for "slow down" (429) or "busy" (503): the page says so instead of the browser's "download failed". Any
 * other answer, or none, follows the address as before (the browser shows what the download itself answers). */
export async function probeFile(request: PublicFetch, file: string): Promise<'go' | 'slow'> {
  try {
    const r = await request(file, { method: 'HEAD' });
    return r.status === 429 || r.status === 503 ? 'slow' : 'go';
  } catch {
    return 'go';
  }
}

/** The host of the page's own address (shown in the honest note: the resident compares it with the printed sheet). */
export function siteHost(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return '';
  }
}

function keepOfferFresh(doc: Document, page: HTMLElement, anchor: HTMLAnchorElement, fetchOffer: () => Promise<Offer | null>, now: () => number): void {
  let offeredAt = now();
  let busy = false;
  const refresh = async () => {
    if (busy || !page.isConnected) return;
    busy = true;
    try {
      const fresh = await fetchOffer();
      if (fresh) {
        anchor.setAttribute('href', fresh.file);
        offeredAt = now();
      }
    } catch {
      /* the old address stays; the next tick asks again */
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => {
    if (!page.isConnected) clearInterval(timer);
    else void refresh();
  }, OFFER_REFRESH_MS);
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible' && offerStale(offeredAt, now())) void refresh();
  });
  anchor.addEventListener('click', () => setTimeout(() => void refresh(), AFTER_PRESS_MS));
}

// Named colours only: this page belongs to the residents' bundle (no operator design tokens there); row PAGE may restyle it.
const CSS = `
.dl{box-sizing:border-box;max-inline-size:34rem;margin:0 auto;padding:1.25rem 1rem 2rem;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:black;display:flex;flex-direction:column;gap:.9rem;line-height:1.45}
.dl h1{font-size:1.45rem;margin:0}.dl .org{color:dimgray;font-size:.95rem;margin:0}
.dl .btn{display:block;text-align:center;text-decoration:none;border-radius:.8rem;padding:1rem;font-size:1.15rem;font-weight:700;border:0;cursor:pointer;background:royalblue;color:white;min-block-size:3.25rem}
.dl .btn.secondary{background:aliceblue;color:black;font-weight:600;font-size:1rem}
.dl .meta{color:dimgray;font-size:.9rem;margin:0}
.dl .sha{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.78rem;direction:ltr;unicode-bidi:isolate;word-break:break-all;color:dimgray;margin:0}
.dl ol{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.6rem}
.dl li{display:grid;grid-template-columns:2rem 1fr;gap:.6rem;align-items:start;background:ghostwhite;border-radius:.7rem;padding:.7rem}
.dl li b{display:grid;place-items:center;inline-size:2rem;block-size:2rem;border-radius:50%;background:royalblue;color:white;font-size:1rem}
.dl .note{background:oldlace;border:thin solid wheat;border-radius:.7rem;padding:.7rem;font-size:.92rem;margin:0}
.dl .err{color:firebrick;margin:0}
.dl h2{font-size:1.05rem;margin:.3rem 0 0}
`;

let sheet: CSSStyleSheet | null = null;

function adoptStyles(doc: Document): void {
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
    }
    if (!doc.adoptedStyleSheets.includes(sheet)) doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  } catch {
    /* an older engine shows the page unstyled - still usable */
  }
}

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const k of kids) e.append(k);
  return e;
}

/** Draw the download page into `host` (the page's entry page of `/d`, registered below). Resolves when the page is drawn. */
export async function mountDownloadPage(host: HTMLElement, env: DownloadEnv): Promise<void> {
  const doc = host.ownerDocument;
  adoptStyles(doc);
  const base = gateBase(env.location.pathname);
  const link = linkFromHash(env.location.hash);
  const platform = detectPlatform(env.navigator.userAgent, env.navigator.maxTouchPoints ?? 0);
  const picked = env.picked && isPackLang(env.picked) ? env.picked : null;
  if (picked) await loadPack(picked); // without it (offline) the words of the same direction
  let lang: Lang = picked ?? chooseLang(env.navigator.language, undefined);
  const page = el(doc, 'main', { class: 'dl', 'data-download-page': platform });
  const setLang = (l: Lang) => {
    lang = l;
    const r = env.root ?? doc.documentElement;
    r.setAttribute('lang', spoken(l));
    r.setAttribute('dir', RTL[l] ? 'rtl' : 'ltr');
  };
  setLang(lang);
  host.replaceChildren(page);
  const say = (key: TextKey, cls = 'meta') => el(doc, 'p', { class: cls, [`data-${key.replace(/_/g, '-')}`]: '' }, text(lang, key));
  if (!link) {
    page.replaceChildren(el(doc, 'h1', {}, text(lang, 'title')), say('bad_link', 'err'));
    return;
  }
  page.replaceChildren(say('loading'));
  const headers = { 'x-gate-building': link };
  type Face = { building?: string; organization?: string; lang?: string };
  let face: Face | null = null;
  try {
    const r = await env.request(`${base}/api/building`, { headers });
    if (r.status === 404) {
      page.replaceChildren(el(doc, 'h1', {}, text(lang, 'title')), say('dead_link', 'err'));
      return;
    }
    if (r.status !== 200) throw new Error('status');
    face = (await r.json()) as Face;
  } catch {
    const again = el(doc, 'button', { class: 'btn secondary', type: 'button', 'data-retry': '' }, text(lang, 'retry'));
    again.addEventListener('click', () => void mountDownloadPage(host, env));
    page.replaceChildren(el(doc, 'h1', {}, text(lang, 'title')), say('failed', 'err'), again);
    return;
  }
  setLang(picked ?? chooseLang(env.navigator.language, face?.lang));
  const head = [el(doc, 'h1', { 'data-building': '' }, String(face?.building ?? '')), el(doc, 'p', { class: 'org' }, `${text(lang, 'title')} · ${String(face?.organization ?? '')}`)];
  const browserKey = (key: TextKey, primary = false) => el(doc, 'a', { class: primary ? 'btn' : 'btn secondary', href: residentsPageUrl(base, link), 'data-continue': '' }, text(lang, key));

  if (platform === 'ios') {
    page.replaceChildren(...head, say('ios_hint'), browserKey('continue', true), say('sign_in'));
    return;
  }
  if (platform === 'other') {
    page.replaceChildren(...head, say('other_hint'), browserKey('in_browser'));
    return;
  }
  let offer: Offer | null = null;
  let slow = false;
  try {
    const r = await env.request(`${base}/api/app/release`, { headers });
    // RELEASE-2690-TRAIN (approved): "slow down" (429) or "busy" (503) is a wait, not a missing app - the page says so and offers a retry
    slow = r.status === 429 || r.status === 503;
    offer = r.status === 200 ? offerOf(await r.json(), base) : null;
  } catch {
    offer = null;
  }
  if (!offer && slow) {
    const again = el(doc, 'button', { class: 'btn secondary', type: 'button', 'data-retry': '' }, text(lang, 'retry'));
    again.addEventListener('click', () => void mountDownloadPage(host, env));
    page.replaceChildren(...head, say('slow_down'), again, browserKey('in_browser'));
    return;
  }
  if (!offer) {
    page.replaceChildren(...head, say('no_app'), browserKey('continue', true));
    return;
  }
  const steps = el(doc, 'ol', { 'data-steps': '' }, ...(['step1', 'step2', 'step3'] as const).map((k, i) => el(doc, 'li', {}, el(doc, 'b', {}, String(i + 1)), el(doc, 'span', {}, text(lang, k)))));
  const anchor = el(doc, 'a', { class: 'btn', href: offer.file, download: offer.filename, type: 'application/vnd.android.package-archive', 'data-download': '' }, text(lang, 'download'));
  // the press asks first (probeFile); only an answer that is not "slow down" follows the address - by a second, programmatic click
  const wait = say('slow_down', 'err');
  wait.hidden = true;
  let follow = false;
  anchor.addEventListener('click', (e) => {
    if (follow) {
      follow = false;
      return;
    }
    e.preventDefault();
    void probeFile(env.request, anchor.getAttribute('href') ?? '').then((answer) => {
      wait.hidden = answer !== 'slow';
      if (answer === 'slow') return;
      follow = true;
      anchor.click();
    });
  });
  keepOfferFresh(doc, page, anchor, async () => {
    const r = await env.request(`${base}/api/app/release`, { headers });
    return r.status === 200 ? offerOf(await r.json(), base) : null;
  }, env.now ?? Date.now);
  page.replaceChildren(
    ...head,
    anchor,
    wait,
    el(doc, 'p', { class: 'meta', 'data-version': '' }, text(lang, 'version', { v: offer.version_name, size: sizeText(offer.size, lang) })),
    el(doc, 'h2', {}, text(lang, 'steps_title')),
    steps,
    el(doc, 'p', { class: 'note', 'data-honest': '' }, text(lang, 'honest', { site: siteHost(env.location.origin) })),
    el(doc, 'a', { class: 'btn', href: handoffUrl(env.location.origin, base, link), 'data-open-app': '' }, text(lang, 'open_app')),
    say('sign_in'),
    el(doc, 'p', { class: 'meta' }, text(lang, 'fingerprint')),
    el(doc, 'p', { class: 'sha', 'data-sha': '' }, offer.sha256),
    browserKey('in_browser'),
  );
}

// RELEASE-2690-TRAIN: the page's entry page of `/<prefix>/d` (row PAGE's registry; each row had left the mount to the other). The page
// keeps its own language choice and its own "continue" addresses; every request goes through api.ts's public door.
registerEntryPage({
  route: 'd',
  render: (ctx) => {
    const host = document.createElement('div');
    void mountDownloadPage(host, {
      location: window.location, navigator: window.navigator, request: publicFetch(window.fetch.bind(window)), root: document.documentElement,
      picked: ctx.lang,
    });
    return host;
  },
});
