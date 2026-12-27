/**
 * REPORT-STICKER-2820: what a phone shows after scanning a fault sticker (`#s.<code>`, boot.ts). The sticker names the equipment and its
 * place, so the person only says what happened; the page knows nothing else. It is built from the public page's own parts and downloads
 * nothing but itself: no font, no library, no address outside its own origin.
 *
 * The code lives in memory only (it leaves the address bar once the page runs) and travels in the `X-Ticket-Token` header. A report keeps
 * one id until it is answered or changed, so a second press or a retry on a bad network never reports twice. Every dead code - unknown,
 * replaced, turned off - is the same screen: no equipment, no organisation, no telephone.
 */
import cssUrl from './report-page.css?url';
import { homePath, withBase } from '../base';
import { brandMark } from '../brand';
import { h, icon } from '../dom';
import { preferredLang, RTL, type Lang } from '../langs';
import { centerScreen, langPicker, themeToggle } from '../page-frame';
import { newRequestId } from '../request-id';
import { applyMode, resolveMode, saveServerMode, storedChoice, storedServerMode, type ThemeMode } from '../theme';
import { asksDanger, cardOf, dangerSent, DETAILS_MAX, edited, EMPTY, fitLongSide, helpOf, needsCheck, outcomeOf, PHOTO_SIDE, photoOriginalOk, picked, received, retryInMs, stickerCode, whenOf, type Card, type Danger, type Draft, type Kind, type Note, type Problem } from './report-model';
import { rt, type ReportKey } from './report-text';

type View = 'loading' | 'unreached' | 'form' | 'known' | 'sent' | 'many' | 'off';

const READ_WAIT_MS = 20_000;
/** A photo on a weak network; the server's own limit for the body is of this order. */
const SEND_WAIT_MS = 90_000;

const KIND_ICON: Record<Kind, string> = {
  elevator: 'M5 3h14v18H5zM12 3v18M7.3 10.5l1.2-1.7 1.2 1.7M14.3 13.5l1.2 1.7 1.2-1.7',
  gate: 'M4 21V5l9-2v18M13 5h5v16M2.5 21h19M9.8 12v1.5',
  light: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.6 1.5 2.6h4c0-1 .7-2 1.5-2.6A6 6 0 0 0 12 3z',
  power: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  water: 'M12 3.5C9 7.5 6 10.6 6 14a6 6 0 0 0 12 0c0-3.4-3-6.5-6-10.5z',
  waste: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  climate: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  other: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.6-.6-2.5z',
};
const PHONE_ICON = 'M7 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 5 5.7a2 2 0 0 1 2-2.2z';

/** The photo as it will travel: smaller, upright, without what the camera wrote beside it. */
async function smaller(file: File): Promise<Blob | 'photoBig' | 'photoType'> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const s = fitLongSide(bmp.width, bmp.height, PHOTO_SIDE);
    const c = document.createElement('canvas');
    c.width = s.w;
    c.height = s.h;
    c.getContext('2d')?.drawImage(bmp, 0, 0, s.w, s.h);
    bmp.close();
    const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/jpeg', 0.8));
    if (blob?.type === 'image/jpeg') return blob;
  } catch {
    /* this browser cannot open it: the server may still */
  }
  return photoOriginalOk(file) ?? file;
}

/** The page's own stylesheet, a file of this origin (CSP style-src 'self'): asked for beside the card, waited for before the form is drawn. */
function styled(): Promise<void> {
  if (document.querySelector('link[data-report-css]')) return Promise.resolve();
  return new Promise((done) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.setAttribute('href', cssUrl);
    css.setAttribute('data-report-css', '');
    css.addEventListener('load', () => done());
    css.addEventListener('error', () => done()); // the form still works plain
    document.head.appendChild(css);
  });
}

class ReportPage {
  private code = '';
  private lang: Lang = preferredLang(navigator.languages) ?? 'he';
  private theme: ThemeMode = resolveMode(storedChoice(), storedServerMode());
  private view: View = 'loading';
  private card: Card | null = null;
  /** of a sticker whose card was refused for its rate */
  private help: ReturnType<typeof helpOf> = null;
  private draft: Draft = EMPTY;
  private insisted = new Set<string>();
  private note: Note | null = null;
  private busy = false;
  private preparing = false;
  /** a press that got no answer: it goes out by itself, by the clock and when the network is back, as long as the page is open */
  private waiting = false;
  private tries = 0;
  private again = 0;
  private firstAt = '';
  private minutes = 1;
  private photoSaved = true;
  private promised = false;
  /** the report that was just received said that a person is in danger: its screen keeps the bell and the number */
  private inDanger = false;
  private shown: View | null = null;
  /** answers of a sticker that was left for another one are dropped */
  private turn = 0;

  constructor(private readonly root: HTMLElement) {
    root.classList.add('report');
    root.setAttribute('aria-live', 'off'); // the page moves the focus itself; a redraw is not news
    window.addEventListener('online', () => {
      if (this.view === 'unreached') void this.load();
      else this.resend();
    });
    // a phone that slept stops the clock of the page
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.resend();
    });
  }

  open(hash: string): void {
    this.turn += 1;
    this.code = stickerCode(hash) ?? '';
    Object.assign(this, { card: null, help: null, draft: EMPTY, insisted: new Set<string>(), note: null, busy: false, preparing: false, waiting: false, tries: 0, inDanger: false });
    try {
      history.replaceState(null, '', homePath());
    } catch {
      /* ignore */
    }
    if (this.code) void this.load();
    else this.go('off');
  }

  // ---------------------------------------------------------------- the three calls

  private async call(route: 'sticker' | 'sticker/check' | 'sticker/report', body?: string | FormData): Promise<{ status: number; data: unknown }> {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), body instanceof FormData ? SEND_WAIT_MS : READ_WAIT_MS);
    const headers: Record<string, string> = { Accept: 'application/json', 'X-Ticket-Token': this.code };
    if (typeof body === 'string') headers['Content-Type'] = 'application/json';
    try {
      const res = await fetch(withBase(`/t/api/${route}`), { method: body === undefined ? 'GET' : 'POST', headers, body, signal: stop.signal, credentials: 'omit', cache: 'no-store',
        redirect: 'error', referrerPolicy: 'no-referrer' });
      return { status: res.status, data: await res.json().catch(() => null) };
    } catch {
      return { status: 0, data: null };
    } finally {
      clearTimeout(timer);
    }
  }

  private async load(): Promise<void> {
    const turn = this.turn;
    this.go('loading');
    const [a] = await Promise.all([this.call('sticker'), styled()]);
    if (turn !== this.turn) return;
    this.card = a.status === 200 ? cardOf(a.data) : null;
    if (this.card) {
      saveServerMode(this.card.theme);
      this.theme = resolveMode(storedChoice(), this.card.theme);
      this.go('form');
      return;
    }
    const o = outcomeOf(a.status, a.data);
    if (o.kind === 'many') {
      this.minutes = o.minutes;
      this.help = helpOf(a.data);
    }
    this.go(o.kind === 'note' ? 'unreached' : o.kind);
  }

  private resend(): void {
    if (this.view === 'form' && this.waiting) void this.send();
  }

  private async send(): Promise<void> {
    const problem = this.draft.problem;
    if (this.busy || this.preparing || !problem) return;
    const turn = this.turn;
    this.busy = true;
    this.waiting = false;
    this.note = null;
    this.draw();
    if (this.draft.mode === 'join' && !this.draft.crid && needsCheck(problem, this.insisted, dangerSent(this.card, this.draft) ?? '')) {
      const c = await this.call('sticker/check', JSON.stringify({ problem }));
      if (turn !== this.turn) return;
      const at = c.status === 200 ? (c.data as { first_at?: unknown } | null)?.first_at : null;
      // the question is only a courtesy: when it gets no answer the report still goes, a danger must not stop here; a dead sticker ends it
      if (outcomeOf(c.status, c.data).kind === 'off') {
        this.refused(c.status, c.data);
        return;
      }
      if (typeof at === 'string') {
        this.busy = false;
        this.firstAt = at;
        this.go('known');
        return;
      }
    }
    await this.report();
  }

  /** The report itself. "Same for me" comes here directly, without asking again. */
  private async report(): Promise<void> {
    const turn = this.turn;
    this.draft = { ...this.draft, crid: this.draft.crid ?? newRequestId() };
    const d = this.draft;
    this.busy = true;
    this.waiting = false;
    this.note = null;
    this.draw();
    const form = new FormData();
    for (const [k, v] of Object.entries({ problem: d.problem, mode: d.mode, details: d.details.trim(), phone: d.phone.trim(), lang: this.lang, client_request_id: d.crid ?? '', website: this.trap }))
      form.append(k, v);
    const danger = dangerSent(this.card, d);
    if (danger) form.append('in_danger', danger);
    if (d.photo) form.append('file', d.photo, 'photo');
    const a = await this.call('sticker/report', form);
    if (turn !== this.turn) return;
    if (a.status !== 200) {
      this.refused(a.status, a.data);
      return;
    }
    this.busy = false;
    this.photoSaved = (a.data as { photo_saved?: unknown } | null)?.photo_saved !== false;
    this.inDanger = danger === 'yes';
    Object.assign(this, received(d));
    this.go('sent');
  }

  private refused(status: number, data: unknown): void {
    this.busy = false;
    const o = outcomeOf(status, data);
    if (o.kind === 'many') this.minutes = o.minutes;
    if (o.kind === 'off') {
      this.card = null;
      this.draft = EMPTY;
    }
    this.note = o.kind === 'note' ? o.note : null;
    this.waiting = this.note === 'offline';
    if (this.waiting) {
      window.clearTimeout(this.again);
      this.again = window.setTimeout(() => this.resend(), retryInMs(this.tries));
      this.tries += 1;
    }
    this.go(o.kind === 'note' ? 'form' : o.kind);
  }

  private async pickPhoto(file: File | undefined): Promise<void> {
    if (!file) return;
    const turn = this.turn;
    this.preparing = true;
    this.note = null;
    this.draw();
    const photo = await smaller(file);
    if (turn !== this.turn) return;
    this.preparing = false;
    if (typeof photo === 'string') this.note = photo;
    else this.change({ photo });
    this.draw();
  }

  private change(patch: Partial<Omit<Draft, 'crid'>>): void {
    this.take(edited(this.draft, patch));
  }

  private take(next: Draft): void {
    if (next !== this.draft && this.waiting) {
      // what waits is the report as it was pressed; a changed one waits for a press, so the page stops promising
      this.waiting = false;
      this.note = null;
      this.root.querySelector('[data-note]')?.remove();
    }
    this.draft = next;
  }

  // ---------------------------------------------------------------- the screens

  private trap = '';
  private t = (k: ReportKey, vars?: Record<string, string | number>) => rt(this.lang, k, vars);
  private frame = (k: string) => (k === 'language' ? 'Language / שפה' : this.t(k as ReportKey));

  private go(view: View): void {
    this.view = view;
    this.draw();
  }

  private top(): HTMLElement {
    const c = this.view === 'off' ? null : this.card;
    return h('header', { class: 'top' },
      h('div', { class: 'brand' }, c?.organization ? brandMark(c.organization, c.logo) : null, c?.organization ? h('div', { class: 'who' }, h('div', { class: 'org', attrs: { dir: 'auto' } }, c.organization)) : null),
      h('div', { class: 'tools' }, themeToggle(this.theme, this.frame, (m) => { this.theme = m; this.draw(); }), langPicker(this.lang, this.frame, (l) => { this.lang = l; this.draw(); })));
  }

  private callButton(): HTMLElement | null {
    const n = (this.card ?? this.help)?.emergency;
    return n ? h('button', { class: 'btn', attrs: { type: 'button', 'data-call': true }, on: { click: () => window.location.assign(`tel:${n}`) } }, icon('', PHONE_ICON), this.t('call')) : null;
  }

  /** A person in danger comes before the report: in an elevator the bell, always; elsewhere only when there is somebody to call.
   * Without a card and without the refusal's help the page does not know what it stands on, so it says both. */
  private urgent(): HTMLElement | null {
    const at = this.card ?? this.help;
    const elevator = at?.kind === 'elevator';
    if (at && !elevator && !at.emergency) return null;
    return h('div', { class: 'urgent', attrs: { role: 'note', 'data-urgent': true } }, h('span', null, this.t(!at ? 'danger' : elevator ? 'stuck' : 'trapped')), this.callButton());
  }

  private pick(p: Problem): void {
    this.take(picked(this.draft, p, this.insisted));
    this.draw();
    if (this.card?.askDanger.includes(p)) this.root.querySelector('[data-ask-danger]')?.scrollIntoView({ block: 'nearest' });
  }

  private answer(danger: Danger): void {
    const went = this.waiting; // the report was already pressed and waits for the network: the answer goes with it, without another press
    this.change({ danger });
    if (went && this.view === 'form') void this.send();
    else this.draw();
  }

  /** STICKER-DANGER-ASK-2830: "is a person in danger now?" - only after a problem the server named, and it never holds the report back. */
  private ask(): HTMLElement | null {
    if (!asksDanger(this.card, this.draft)) return null;
    const one = (v: 'yes' | 'no') => h('button', { class: 'btn', attrs: { type: 'button', disabled: this.busy, 'aria-pressed': String(this.draft.danger === v), 'data-k': `danger-${v}`, 'data-danger': v },
      on: { click: () => this.answer(v) } }, this.t(v));
    return h('div', { class: 'ask', attrs: { role: 'group', 'aria-labelledby': 'r-danger', 'data-ask-danger': true } }, h('h2', { attrs: { id: 'r-danger' } }, this.t('ask')), h('div', { class: 'two' }, one('yes'), one('no')));
  }

  private button(key: ReportKey, primary: boolean, run: () => void): HTMLElement {
    return h('button', { class: `btn block${primary ? ' primary' : ''}`, attrs: { type: 'button', disabled: this.busy, 'data-k': key }, on: { click: run } }, this.t(key));
  }

  private form(c: Card): HTMLElement {
    const d = this.draft;
    const bad = this.note === 'phoneBad';
    const details = h('input', { class: 'input', attrs: { id: 'r-details', maxlength: DETAILS_MAX, placeholder: this.t('detailsPh'), dir: 'auto', autocomplete: 'off', disabled: this.busy, 'data-k': 'details' },
      on: { input: (e) => this.change({ details: (e.target as HTMLInputElement).value }) } });
    details.value = d.details;
    const phone = h('input', { class: 'input', attrs: { id: 'r-phone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', dir: 'ltr', maxlength: 20, disabled: this.busy, 'data-k': 'phone', 'aria-invalid': bad ? 'true' : null,
      'aria-describedby': 'r-phone-for' }, on: { input: (e) => this.change({ phone: (e.target as HTMLInputElement).value }) } });
    phone.value = d.phone;
    const file = h('input', { class: 'file', attrs: { type: 'file', accept: 'image/jpeg,image/png', capture: 'environment', disabled: this.busy || this.preparing, 'data-k': 'photo' },
      on: { change: (e) => void this.pickPhoto((e.target as HTMLInputElement).files?.[0]) } });
    const trap = h('input', { attrs: { name: 'website', tabindex: -1, autocomplete: 'off' }, on: { input: (e) => { this.trap = (e.target as HTMLInputElement).value; } } });
    trap.value = this.trap;
    const ready = !!d.problem && !this.preparing;
    return h('div', { class: 'page' }, this.top(),
      h('main', { class: 'col' },
        c.kind === 'elevator' ? this.urgent() : null, // before anything else on the page
        h('section', { class: 'card thing' }, h('div', { class: 'mark' }, icon('', KIND_ICON[c.kind])), h('h1', { class: 'title', attrs: { tabindex: -1 } }, h('bdi', {}, c.name)),
          c.place ? h('div', { class: 'where' }, icon('pin'), h('span', { attrs: { dir: 'auto' } }, c.place)) : null),
        c.kind === 'elevator' ? null : this.urgent(),
        h('section', { class: 'card' }, h('h2', { attrs: { id: 'r-what' } }, this.t('what')),
          h('div', { class: 'faults', attrs: { role: 'group', 'aria-labelledby': 'r-what' } }, ...c.problems.map((p) => h('button', { class: 'btn',
            attrs: { type: 'button', disabled: this.busy, 'aria-pressed': String(d.problem === p), 'data-k': `p-${p}`, 'data-problem': p }, on: { click: () => this.pick(p) } },
          this.t(`p_${p}`)))), this.ask()),
        h('section', { class: 'card more' },
          h('div', { class: 'field' }, h('label', { attrs: { for: 'r-details' } }, this.t('details')),
            h('div', { class: 'row' }, details, h('label', { class: 'btn cam' }, icon('camera'), h('span', null, this.t('photo')), file))),
          this.preparing ? h('p', { class: 'note-ok', attrs: { role: 'status' } }, this.t('photoWait')) : null,
          d.photo && !this.preparing ? h('p', { class: 'note-ok', attrs: { role: 'status', 'data-photo-on': true } }, icon('image'), this.t('photoOn'),
            h('button', { class: 'btn ghost', attrs: { type: 'button', disabled: this.busy, 'data-k': 'drop' }, on: { click: () => { this.change({ photo: null }); this.draw(); } } }, this.t('photoDrop'))) : null,
          h('div', { class: 'field' }, h('label', { attrs: { for: 'r-phone' } }, this.t('phone')), phone, h('div', { class: 'muted small', attrs: { id: 'r-phone-for' } }, this.t('phoneFor'))),
          // a field no person sees: what a robot fills in is thrown away
          h('div', { class: 'trap', attrs: { 'aria-hidden': 'true' } }, trap)),
        this.lang === 'ar' || this.lang === 'ru' ? h('div', { class: 'foot' }, h('div', { class: 'prelim', attrs: { 'data-prelim': true } }, this.t('prelim'))) : null),
      h('div', { class: 'bar' },
        this.note ? h('div', { class: `banner ${this.note === 'offline' ? 'info' : 'bad'}`, attrs: { role: 'alert', 'data-note': this.note } }, this.t(this.note)) : null,
        h('button', { class: 'btn primary', attrs: { type: 'button', disabled: !ready || this.busy, 'aria-busy': this.busy ? 'true' : null, 'data-k': 'send', 'data-report-send': true }, on: { click: () => { this.tries = 0; void this.send(); } } },
          d.problem && !this.busy ? icon('send') : null, this.t(this.busy ? 'sending' : d.problem ? 'send' : 'pick'))));
  }

  private message(ic: string, ok: boolean, title: ReportKey, lines: (string | null)[], ...buttons: (HTMLElement | null)[]): HTMLElement {
    const c = this.view === 'off' ? null : this.card; // a dead sticker says nothing about what it once stood on
    return centerScreen('page', this.top(), [this.view === 'known' || this.view === 'many' || this.view === 'unreached' || (this.view === 'sent' && this.inDanger) ? this.urgent() : null,
      h('div', { class: `msg-icon${ok ? ' ok' : ''}` }, icon(ic)), h('h1', { class: 'msg-title', attrs: { tabindex: -1, 'data-view': this.view } }, this.t(title)),
      ...lines.map((l) => (l ? h('p', { class: 'msg-body' }, l) : null)),
      c ? h('p', { class: 'where' }, icon('pin'), h('span', { attrs: { dir: 'auto' } }, [c.name, c.place].filter(Boolean).join(', '))) : null,
      buttons.some(Boolean) ? h('div', { class: 'stackbtn' }, ...buttons) : null]);
  }

  private known(): HTMLElement {
    const w = whenOf(this.firstAt, Date.now(), this.lang);
    return this.message('clock', false, 'knownTitle', [this.t('knownBody', { when: this.t(w.day, { t: w.time, d: w.date }) })], this.ask(),
      this.button('me', true, () => void this.report()),
      this.button('different', false, () => {
        if (this.draft.problem) this.insisted.add(this.draft.problem);
        this.change({ problem: '', danger: '' });
        this.go('form');
      }));
  }

  private screen(): HTMLElement {
    if (this.view === 'off') return this.message('info', false, 'offTitle', [this.t('offBody')]);
    if (this.view === 'unreached') return this.message('alert', false, 'loadTitle', [this.t('loadBody')], this.button('retry', true, () => void this.load()));
    if (this.view === 'many') {
      return this.message('clock', false, 'manyTitle', [this.minutes > 1 ? this.t('manyBody', { n: this.minutes }) : this.t('manySoon')],
        this.button(this.card ? 'back' : 'retry', false, () => (this.card ? this.go('form') : void this.load())));
    }
    if (this.view === 'known') return this.known();
    if (this.view === 'sent') {
      return this.message('done', true, 'sentTitle', [[this.t('sentBody'), this.promised ? this.t('sentPhone') : ''].filter(Boolean).join(' '), this.photoSaved ? null : this.t('noPhoto')],
        this.button('sentAgain', false, () => this.go('form')));
    }
    if (this.view === 'form' && this.card) return this.form(this.card);
    return centerScreen('page', this.top(), [h('div', { class: 'spinner', attrs: { role: 'status', 'aria-label': this.t('loading') } })]);
  }

  private draw(): void {
    document.documentElement.lang = this.lang;
    document.documentElement.dir = RTL.has(this.lang) ? 'rtl' : 'ltr';
    applyMode(this.theme);
    document.title = this.view === 'off' ? this.t('offTitle') : (this.card?.name ?? '');
    const at = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.k : undefined;
    const scroll = window.scrollY;
    const fresh = this.shown !== this.view;
    const first = this.shown === null || this.shown === 'loading';
    this.root.replaceChildren(this.screen());
    this.shown = this.view;
    // a new screen starts at its title; a redraw of the same one leaves the person where they were
    if (fresh) {
      window.scrollTo(0, 0);
      if (!first) this.root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, scroll);
      if (at) this.root.querySelector<HTMLElement>(`[data-k="${at}"]`)?.focus({ preventScroll: true });
    }
    if (this.note === 'phoneBad') this.root.querySelector<HTMLElement>('#r-phone')?.focus();
  }
}

/** Shows the sticker of the address; the answer takes the address of another sticker scanned in the same tab. */
export function mountReport(root: HTMLElement, hash: string): (hash: string) => void {
  const page = new ReportPage(root);
  page.open(hash);
  return (next) => page.open(next);
}
