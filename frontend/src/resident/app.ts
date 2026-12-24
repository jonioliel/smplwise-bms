/**
 * TENANTS-PAGE-2690: the frame of the residents' page (docs/changes/CR-TENANTS-2690.md 10.1, 10.3; docs/security/TENANTS_RESIDENT_GATE.md).
 * The way in: the building's name and one field (the phone), the 6-digit code from WhatsApp that goes on by itself (typed, pasted or
 * filled by the phone), then home. The device decides the first screen: a paired phone opens home with no link; the link only opens the
 * first screen of a new pairing. Offline or while the site updates, the saved content is shown with a banner, never an error page.
 * The bottom bar shows the sections the installation carries and the building switched on (registry.ts), at most five.
 * Security review: a link in the address is kept in memory until the gate confirms it (L1); sign-out forgets the person at once, also
 * without a connection, and home never opens again until the gate has heard it (L2). Follow-up review: the sign-out request leaves before
 * and without the storage (P-L1); every sign-out starts a new generation and an answer of an older one is dropped (P-L2).
 * RESIDENT-SAME-PERSON-2780: every request names the device the page is drawn for, and every answer is checked against the generation it
 * was asked in before it is used; when the gate's session is another device's by now, nothing was sent and the page says so (`changed`).
 */
import { PERSON_CHANGED, type BuildingFace, type Failure, type GateClient, type Me, type Result } from './api';
import { logoAddress, type Place } from './base';
import { appVersionOf, updateOfferOf, type AppBridge, type UpdateOffer } from './bridge';
import { h, icon, ICONS, logoImage, noticeLink } from './dom';
import { patch } from './patch';
import { swLogo } from './logo';
import { bootPlan, chooseLang, codeReady, digitsOf, exchangeOutcome, pairRefusal, phoneLooksValid, type Worded } from './flow';
import { entryPage, sections, tabsFor, type SectionCtx } from './registry';
import type { SavedState } from './store';
import { LANG_SELF, LANGS, RTL, cardUnits, dateText, hasPack, isLang, langLabel, loadPack, pick, preliminaryNote, spoken, text, type Key, type Lang } from './text';

interface Env {
  root: HTMLElement;
  place: Place;
  api: GateClient;
  store: SavedState;
  bridge: AppBridge | null;
  nav: readonly string[];
  /** replaces the address without a load (the link stays in the fragment) */
  replaceUrl(url: string): void;
}

type View = 'loading' | 'first' | 'code' | 'approval' | 'early' | 'needLink' | 'linkDead' | 'unavailable' | 'offline' | 'app' | 'updateRequired' | 'changed';

interface CodeState {
  attempt: string;
  expiresAt: number;
  resendAt: number;
  refusal: Worded | null;
  ended: boolean;
}

export class ResidentApp {
  private readonly env: Env;
  private lang: Lang;
  private view: View = 'loading';
  private me: Me | null = null;
  /** the paired device `me` named last: another one is another person (`here`) */
  private who = '';
  private face: BuildingFace | null;
  private link: string | null;
  private banner: 'offline' | 'updating' | null = null;
  private tab: string;
  private phone = '';
  private firstError: Worded | null = null;
  private code: CodeState | null = null;
  private busy = false;
  private retrying = false;
  private typed = '';
  private timer: ReturnType<typeof setInterval> | null = null;
  private flushing: Promise<boolean> | null = null;
  /** the device of a sign-out the gate has not heard yet, in memory: a browser that keeps no storage still tells the gate (review P-L1) */
  private signoutOwed: string | null = null;
  /** raised by every sign-out: an answer to a request of an older generation is dropped, never shown or kept (review P-L2) */
  private generation = 0;
  /** the tab drawn last: it hears `leave` when the frame draws another, a screen that is not the app, or the person is gone (committee
   * review F1, TENANTS-COMMITTEE-PHOTOS-PHONE-2750) */
  private drawn = '';
  private readonly offer: UpdateOffer | null;
  /** TENANTS-RESIDENT-LANG-AR-RU-2750: the first screen's pick could not load its pack (offline); a later pick wins over an earlier one */
  private langFailed = false;
  /** RESIDENT-FIRST-DAY-2800: the day this phone opens, as the gate said it */
  private firstDay = '';
  private langAsk = 0;

  constructor(env: Env) {
    this.env = env;
    const saved = env.store.read();
    this.face = saved.face;
    this.link = env.place.link ?? saved.link;
    // a link in the address stays in memory: toFirst() keeps it once the gate has confirmed it, and a paired device never needs it, so
    // a link of another (or an invented) building never replaces the saved one (security review L1)
    if (env.place.link && env.place.link !== saved.link) this.face = null;
    env.api.useTimeouts(this.face?.timeouts); // TENANTS-ANSWERS-A-2690 Q57: the gate's waits as last seen, until it answers again
    this.tab = saved.tab ?? 'home';
    this.lang = chooseLang(saved.lang, saved.me, saved.face, env.nav);
    this.offer = updateOfferOf(env.bridge);
    this.applyLang();
  }

  // ---------------------------------------------------------------- start

  async start(): Promise<void> {
    this.show('loading');
    await this.ensurePack(); // a picked Arabic or Russian before the first screen; offline, the words of the same direction until it loads
    const entry = this.env.place.page === 'd' ? entryPage('d') : null;
    if (entry) {
      const node = entry.render({ lang: this.lang, link: this.link, face: this.face, continueToApp: () => void this.continueFromEntry() });
      if (node) {
        this.env.root.replaceChildren(node);
        return;
      }
    }
    await this.boot();
  }

  private async continueFromEntry(): Promise<void> {
    this.env.replaceUrl(this.link ? `./#${this.link}` : './');
    await this.boot();
  }

  private async boot(): Promise<void> {
    if (this.offer?.required) return this.show('updateRequired');
    const gen = this.generation;
    const owed = await this.flushSignout();
    if (gen !== this.generation) return; // signed out meanwhile: that sign-out leads on
    if (owed) {
      // signed out while the gate could not be told: whatever the device's cookie still opens, home never opens before the gate hears it
      return this.gone(this.signoutOwed); // also a copy of the person another tab of this page kept after the sign-out
    }
    const saved = this.env.store.read();
    const s = await this.env.api.openSession();
    if (gen !== this.generation) return;
    const outcome = exchangeOutcome(s.ok ? null : s.failure);
    const plan = bootPlan({ exchange: outcome, link: this.link, saved: saved.paired && !!saved.me });
    // a gate that answers 404 (switched off, another prefix) will refresh nothing: the person is forgotten, like on a signed-out device
    if (outcome === 'gone') this.env.store.forgetPersonal();
    if (!s.ok && outcome === 'early') return this.early(s.failure);
    switch (plan) {
      case 'home':
        return this.enter();
      case 'first':
      case 'needLink':
        return this.gone(); // also a copy kept without the paired mark (another tab of this page after a sign-out)
      case 'approval':
        return this.show('approval');
      case 'savedOffline':
      case 'savedUpdating':
        this.here(saved.me!);
        this.banner = plan === 'savedOffline' ? 'offline' : 'updating';
        return this.show('app');
      case 'offline':
        return this.show('offline');
      default:
        return this.show('unavailable');
    }
  }

  /** The device holds a session: who it is, then home. */
  private async enter(): Promise<void> {
    const gen = this.generation;
    const r = await this.env.api.me();
    if (gen !== this.generation) return; // asked before a sign-out: dropped, never kept
    if (r.ok) {
      this.here(r.value);
      this.banner = null;
      this.env.api.useTimeouts(r.value.timeouts);
      this.env.store.patch({ me: r.value, paired: true });
      if (!this.env.store.read().lang) this.setLangQuiet(chooseLang(null, r.value, this.face, this.env.nav));
      return this.show('app');
    }
    const saved = this.env.store.read();
    const outcome = exchangeOutcome(r.failure);
    if (outcome === 'signedOut') return this.gone();
    if (outcome === 'early') return this.early(r.failure);
    if (saved.me && (outcome === 'offline' || outcome === 'down')) {
      this.here(saved.me);
      this.banner = outcome === 'offline' ? 'offline' : 'updating';
      return this.show('app');
    }
    return this.show(outcome === 'offline' ? 'offline' : 'unavailable');
  }

  /** RESIDENT-FIRST-DAY-2800: this phone is paired, and the first day of its card has not come. Nothing of the place before is kept. */
  private early(f: Failure): void {
    this.newGeneration();
    this.env.store.forgetPersonal();
    this.firstDay = f.firstDay ?? '';
    this.show('early');
  }

  /** Who is on the page. Another device than the last one is another person, without a sign-out here too (another tab of this browser
   * signed them in): a new generation, so no section keeps what it held, and a frame drawn anew - never over the previous person's in
   * place (RELEASE-2760-TRAIN with RESIDENT-FRAME-REDRAW-2760). */
  private here(me: Me): void {
    const id = me.device.id;
    if (this.who && this.who !== id) {
      this.newGeneration();
      this.env.root.replaceChildren();
    }
    this.who = id;
    this.me = me;
  }

  /** The person is gone without a sign-out on this page (the gate ended the device, another tab signed out): forgotten and off the
   * screen at once, before the gate is asked which building this is (RELEASE-2760-TRAIN). `of`: only that device is gone. */
  private async gone(of: string | null = null): Promise<void> {
    this.newGeneration();
    this.forgetSaved(of);
    this.me = this.banner = null;
    if (this.view === 'app') this.show('loading');
    return this.link ? this.toFirst() : this.show('needLink');
  }

  /** RESIDENT-SAME-PERSON-2780: what is saved is of the device `of`, or of nobody (a browser that keeps no storage). */
  private savedIs(of: string): boolean {
    return (this.env.store.read().who ?? of) === of;
  }

  /** Forgets what is saved, unless it is of another person than `of` (another tab signed them in): false then. */
  private forgetSaved(of: string | null): boolean {
    const own = !of || this.savedIs(of);
    if (own) this.env.store.forgetPersonal();
    return own;
  }

  /** RESIDENT-SAME-PERSON-2780: there was a new sign-in here since the page was drawn. What was just asked did not leave; the person of
   * the page goes off the screen, and the page goes on, by a press, as whoever is signed in now. */
  private personChanged(of: string): void {
    this.newGeneration();
    this.forgetSaved(of);
    this.me = this.banner = null;
    this.tab = 'home';
    this.show('changed');
  }

  /** The first screen needs the building's public name (from the link). */
  private async toFirst(): Promise<void> {
    this.me = null;
    this.code = null;
    const gen = this.generation;
    const r = await this.env.api.building();
    if (gen !== this.generation) return;
    if (r.ok) {
      this.face = r.value;
      this.env.api.useTimeouts(r.value.timeouts);
      this.env.store.patch({ face: r.value, link: this.link });
      this.applyLang(); // the page's name (Q34) is the document's title
      return this.show('first');
    }
    if (r.failure.status === 404 || r.failure.code === 'no_link') return this.show(this.link ? 'linkDead' : 'needLink');
    if (this.face) return this.show('first'); // offline or busy: the saved name; sending a code says what is wrong
    return this.show(r.failure.offline ? 'offline' : 'unavailable');
  }

  /** Retry after offline / updating (the banner's button, the browser coming back online). */
  async retry(): Promise<void> {
    if (this.retrying) return;
    this.retrying = true; // its own flag: `busy` belongs to the code screens and would leave the first screen's button disabled
    try {
      await this.boot();
    } finally {
      this.retrying = false;
    }
  }

  get hasBanner(): boolean {
    return this.banner !== null || this.view === 'offline' || this.view === 'unavailable';
  }

  /** The browser is back online: a sign-out made offline reaches the gate, then a screen that waits for the connection tries again. */
  async back(): Promise<void> {
    if ((await this.ensurePack()) && this.view !== 'code') { // the code screen keeps what is being typed
      this.keepTyped();
      this.render();
    }
    await this.flushSignout();
    if (this.hasBanner) await this.retry();
  }

  /** Tells the gate of a sign-out it has not heard yet (one at a time); true while it still could not be told. The mark is in memory
   * and in the storage: either one is enough (a browser that keeps no storage, a page started again). */
  private flushSignout(): Promise<boolean> {
    if (!this.signoutOwed && !this.env.store.read().signoutPending) return Promise.resolve(false);
    return this.flushing ??= this.tellSignout().finally(() => { this.flushing = null; });
  }

  /** The two marks may be of two devices (RESIDENT-SAME-PERSON-2780): each is told for its own, and one's answer never clears the other. */
  private async tellSignout(): Promise<boolean> {
    for (let i = 0; i < 2; i += 1) {
      const saved = this.env.store.read();
      const of = this.signoutOwed ?? (saved.signoutPending ? saved.signoutOf ?? '' : null);
      if (of === null) break;
      const r = await this.env.api.signout(of || undefined);
      if (!r.ok && r.failure.status !== 401) return true; // 401: the device is ended, or no longer this browser's
      if (this.signoutOwed === of) this.signoutOwed = null;
      if ((this.env.store.read().signoutOf ?? '') === of) this.env.store.patch({ signoutPending: false, signoutOf: null });
    }
    return false;
  }

  // ---------------------------------------------------------------- language

  private applyLang(): void {
    const html = document.documentElement;
    html.lang = spoken(this.lang); // the language of the words on the screen (a pack not loaded yet reads in its direction's language)
    html.dir = RTL[this.lang] ? 'rtl' : 'ltr';
    document.title = this.pageName();
  }

  /** TENANTS-ANSWERS-A-2690 (owner Q34): the page's name - the management's setting, else "הבניין שלי" / "My Building". */
  private pageName(): string {
    return this.face?.page_name?.trim() || text(this.lang, 'appName');
  }

  /** TENANTS-ANSWERS-A-2690 (owner Q35): the first screen's logos - ours (drawn here) and the developer's (the gate's `logo/` route),
   * each as the management set it; none of them: the building mark as before. */
  private logos(): HTMLElement {
    const logos = this.face?.logos;
    const ours = logos ? logos.ours : true;
    const address = logoAddress(this.env.place.prefix, logos?.developer);
    const developer = address ? logoImage(address, this.t('developerLogo')) : null;
    if (!ours && !developer) return h('div', { class: 'mark' }, icon(ICONS.building, 'ic big'));
    const row = h('div', { class: 'logos', attrs: { 'data-logos': '' } });
    if (ours) row.appendChild(swLogo('SmplWise'));
    if (developer) row.appendChild(developer);
    return row;
  }

  private setLangQuiet(lang: Lang): void {
    this.lang = lang;
    this.applyLang();
  }

  /** The resident's pick, kept on the device once the page speaks it. Arabic and Russian load their pack first (a part of its own); when it
   * cannot load (offline) nothing changes and the caller says so (false). A later pick wins over an earlier one still loading. */
  private async setLang(lang: Lang): Promise<boolean> {
    const ask = ++this.langAsk;
    const ok = await loadPack(lang);
    if (ask !== this.langAsk || !ok) return ok;
    this.langFailed = false;
    this.env.store.patch({ lang });
    this.setLangQuiet(lang);
    this.keepTyped();
    this.render();
    return true;
  }

  /** The first screen draws again in another language: the number typed so far stays in its field. */
  private keepTyped(): void {
    if (this.view !== 'first') return;
    const field = this.env.root.querySelector<HTMLInputElement>('#res-phone');
    if (field) this.phone = field.value;
  }

  /** The picked language's pack, when it is not here yet: true when it arrived now (the page draws again in it). */
  private async ensurePack(): Promise<boolean> {
    if (hasPack(this.lang) || !(await loadPack(this.lang))) return false;
    this.applyLang();
    return true;
  }

  private t(key: Key, vars?: Record<string, string | number>): string {
    return text(this.lang, key, vars);
  }

  // ---------------------------------------------------------------- drawing

  private show(view: View): void {
    if (view !== 'code' && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.view = view;
    this.render();
    const head = this.env.root.querySelector<HTMLElement>('h1');
    // RESIDENT-FRAME-REDRAW-2760: the frame drawn again in place keeps the focus where it is (a press, a typed word)
    if (head && view !== 'code' && view !== 'first' && !this.env.root.contains(document.activeElement)) head.focus({ preventScroll: true });
  }

  private render(): void {
    const v = this.view;
    if (v !== 'app') this.leave(false);
    const screen = v === 'first' ? this.firstScreen()
      : v === 'code' ? this.codeScreen()
        : v === 'app' ? this.appFrame()
          : v === 'loading' ? this.message('loading', null, 'loading', null)
            : v === 'approval' ? this.message('approval', 'approvalTitle', 'approvalBody', { key: 'checkAgain', run: () => void this.retry() }, ICONS.clock)
              : v === 'early' ? this.message('early', 'earlyTitle', 'earlyBody', { key: 'checkAgain', run: () => void this.retry() }, ICONS.clock, { day: dateText(this.lang, `${this.firstDay}T12:00:00`) })
              : v === 'needLink' ? this.message('need-link', 'needLinkTitle', 'needLinkBody', null, ICONS.building)
                : v === 'linkDead' ? this.message('link-dead', 'linkDeadTitle', 'linkDead', null, ICONS.alert)
                  : v === 'offline' ? this.message('offline', 'offlineTitle', 'offlineBody', { key: 'retry', run: () => void this.retry() }, ICONS.offline)
                    : v === 'updateRequired' ? this.updateRequired()
                      : v === 'changed' ? this.message('changed', 'changedTitle', 'changedBody', { key: 'changedGo', run: () => void this.retry() }, ICONS.user)
                      : this.message('unavailable', 'unavailableTitle', 'unavailableBody', { key: 'retry', run: () => void this.retry() }, ICONS.alert);
    // RESIDENT-FRAME-REDRAW-2760: the app's frame on the page is drawn again in place (patch.ts): only what changed changes, a press
    // under the finger, the focus and typed text stay; every other screen is drawn anew
    const now = this.env.root.firstElementChild;
    if (v === 'app' && now?.className === 'frame') patch(now, screen);
    else this.env.root.replaceChildren(screen);
  }

  private message(name: string, title: Key | null, body: Key, action: { key: Key; run: () => void } | null, ic: string = ICONS.building, vars?: Record<string, string>): HTMLElement {
    return h('main', { class: 'screen center', attrs: { 'data-screen': name } },
      h('div', { class: 'mark' }, icon(ic, 'ic big')),
      title ? h('h1', { attrs: { tabindex: -1 } }, this.t(title)) : null,
      h('p', { class: 'lead' }, this.t(body, vars)),
      action ? h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: action.run } }, this.t(action.key)) : null);
  }

  /** TENANTS-RESIDENT-LANG-AR-RU-2750: four languages do not fit a phone's top row as buttons - the first screen offers the phone's own list
   * (a select, each language named in its own script); settings shows them as buttons. Owner decision 2026-12-20: the list marks a
   * preliminary translation beside its name (`langLabel`); the closed picker shows the name alone (the select lies over it, unseen), so a
   * long mark never widens the top row. */
  private langSwitch(): HTMLElement {
    const select = h('select', {
      class: 'lang-select', attrs: { 'aria-label': this.t('languageTitle'), 'data-action': 'lang' },
      on: { change: (e) => this.pickLang((e.target as HTMLSelectElement).value) },
    }, ...LANGS.map((l) => h('option', { attrs: { value: l, lang: l, selected: l === this.lang } }, langLabel(l))));
    return h('label', { class: 'lang-pick' }, icon(ICONS.globe),
      h('span', { attrs: { lang: this.lang, 'aria-hidden': 'true', 'data-role': 'lang-now' } }, LANG_SELF[this.lang]), select, icon(ICONS.down, 'ic end'));
  }

  private pickLang(value: string): void {
    if (!isLang(value) || value === this.lang) return;
    void this.setLang(value).then((ok) => {
      if (ok) return;
      this.langFailed = true; // the pack did not load: the screen stays in its language and says so
      this.keepTyped();
      this.render();
    });
  }

  private refusalEl(w: Worded | null): HTMLElement | null {
    return w ? h('p', { class: 'refusal', attrs: { role: 'alert', 'data-role': 'refusal' } }, icon(ICONS.alert), this.t(w.key, w.vars)) : null;
  }

  // ---------------------------------------------------------------- the first opening: the building and one field

  private firstScreen(): HTMLElement {
    const input = h('input', {
      class: 'field', attrs: {
        id: 'res-phone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', dir: 'ltr', maxlength: 24, required: true,
        'aria-describedby': this.firstError ? 'res-phone-error' : null,
      },
    });
    input.value = this.phone;
    const submit = (e: Event): void => {
      e.preventDefault();
      void this.sendCode(input.value);
    };
    const err = this.refusalEl(this.firstError);
    if (err) err.id = 'res-phone-error';
    const note = preliminaryNote(this.lang); // owner decision 2026-12-20: one quiet line at the foot of the screen, never a banner
    return h('main', { class: 'screen first', attrs: { 'data-screen': 'first' } },
      h('div', { class: 'top-row' }, this.logos(), this.langSwitch()),
      this.langFailed ? h('p', { class: 'refusal', attrs: { role: 'alert', 'data-role': 'lang-refusal' } }, icon(ICONS.alert), this.t('langFailed')) : null,
      this.face?.organization ? h('p', { class: 'org', attrs: { 'data-site-name': '' } }, this.face.organization) : null,
      h('h1', { attrs: { tabindex: -1 } }, this.face?.building ?? this.pageName()),
      h('p', { class: 'lead' }, this.t('firstLead')),
      h('form', { class: 'stack', attrs: { novalidate: true }, on: { submit } },
        h('label', { class: 'label', attrs: { for: 'res-phone' } }, this.t('phoneLabel')),
        input,
        err,
        h('button', { class: 'btn', attrs: { type: 'submit', 'data-action': 'send-code', disabled: this.busy } }, this.t(this.busy ? 'sending' : 'sendCode'))),
      noticeLink(this.face?.privacy_notice_url, this.t('privacyNotice')),
      note ? h('p', { class: 'prelim', attrs: { 'data-role': 'preliminary' } }, note) : null);
  }

  private async sendCode(raw: string): Promise<void> {
    if (this.busy) return;
    this.phone = raw.trim();
    if (!phoneLooksValid(this.phone)) {
      this.firstError = { key: 'phoneInvalid' };
      this.render();
      this.env.root.querySelector<HTMLInputElement>('#res-phone')?.focus();
      return;
    }
    this.busy = true;
    this.firstError = null;
    if (this.view === 'first') this.render();
    const gen = this.generation;
    await this.flushSignout(); // an earlier sign-out made offline ends that device first (pairing again replaces its cookie)
    const r = await this.env.api.pairStart(this.phone);
    this.busy = false;
    if (gen !== this.generation) return;
    if (!r.ok) {
      this.firstError = pairRefusal(r.failure);
      if (r.failure.status === 404) return this.show('linkDead');
      this.code = null;
      return this.show('first');
    }
    const now = Date.now();
    this.code = { attempt: r.value.attempt, expiresAt: now + r.value.expires_in * 1000, resendAt: now + r.value.resend_in * 1000, refusal: null, ended: false };
    this.show('code');
    this.env.root.querySelector<HTMLInputElement>('#res-code')?.focus(); // ready for typing or the phone's code suggestion
    this.startTimer();
  }

  // ---------------------------------------------------------------- the code: six digits, typed, pasted or filled in; it goes on by itself

  private codeScreen(): HTMLElement {
    const c = this.code!;
    const input = h('input', {
      class: 'field code', attrs: {
        id: 'res-code', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]*', maxlength: 6, dir: 'ltr',
        'aria-describedby': 'res-code-hint', disabled: c.ended, readonly: this.busy,
      },
    });
    if (this.busy) input.value = this.typed;
    const take = (value: string): void => {
      const digits = digitsOf(value);
      if (input.value !== digits) input.value = digits;
      if (digits.length > 0 && c.refusal && !c.ended) {
        c.refusal = null;
        this.env.root.querySelector('[data-role="refusal"]')?.remove();
      }
      if (codeReady(digits)) void this.verify(digits);
    };
    input.addEventListener('input', () => take(input.value));
    input.addEventListener('paste', (e) => {
      const pasted = (e as ClipboardEvent).clipboardData?.getData('text') ?? '';
      e.preventDefault();
      take(pasted);
    });
    const phone = h('bdi', { attrs: { dir: 'ltr' } }, this.phone);
    const sent = h('p', { class: 'lead', attrs: { 'data-role': 'sent' } });
    const [before, after] = this.t('codeSentTo', { phone: '\u0000' }).split('\u0000');
    sent.append(before ?? '', phone, after ?? '');
    return h('main', { class: 'screen code-screen', attrs: { 'data-screen': 'code' } },
      h('div', { class: 'mark' }, icon(ICONS.chat, 'ic big')),
      h('h1', { attrs: { tabindex: -1 } }, this.t('codeTitle')),
      sent,
      h('div', { class: 'stack' },
        h('label', { class: 'label', attrs: { for: 'res-code' } }, this.t('codeLabel')),
        input,
        h('p', { class: 'hint', attrs: { id: 'res-code-hint' } }, this.busy ? this.t('checking') : this.t('codeHint')),
        this.refusalEl(c.refusal),
        h('div', { class: 'resend', attrs: { 'data-role': 'resend' } }, this.resendEl())),
      h('p', { class: 'note' }, icon(ICONS.shield), this.t('codeNever')),
      h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'change-number' }, on: { click: () => this.changeNumber() } }, this.t('changeNumber')));
  }

  private resendEl(): HTMLElement {
    const c = this.code!;
    const left = Math.ceil((c.resendAt - Date.now()) / 1000);
    if (left > 0 && !c.ended) return h('span', { class: 'hint', attrs: { 'aria-live': 'off' } }, this.t('resendIn', { s: left }));
    return h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'resend', disabled: this.busy }, on: { click: () => void this.sendCode(this.phone) } }, this.t('resend'));
  }

  private startTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      const c = this.code;
      if (this.view !== 'code' || !c) return;
      if (!c.ended && Date.now() >= c.expiresAt) {
        c.ended = true;
        c.refusal = { key: 'codeEnded' };
        this.render();
        return;
      }
      const slot = this.env.root.querySelector('[data-role="resend"]');
      if (slot && !slot.querySelector('button')) slot.replaceChildren(this.resendEl());
    }, 1000);
  }

  private changeNumber(): void {
    this.code = null;
    this.firstError = null;
    this.show('first');
    this.env.root.querySelector<HTMLInputElement>('#res-phone')?.focus();
  }

  private async verify(code: string): Promise<void> {
    const c = this.code;
    if (!c || this.busy || c.ended) return;
    this.busy = true;
    this.typed = code;
    this.render();
    const gen = this.generation;
    const r = await this.env.api.pairVerify(c.attempt, code);
    this.typed = '';
    this.busy = false;
    if (gen !== this.generation) return;
    if (r.ok) {
      this.code = null;
      if (r.value.state === 'pending_approval') return this.show('approval');
      return this.afterPaired();
    }
    c.refusal = pairRefusal(r.failure);
    if (c.refusal.key === 'codeEnded' || r.failure.code === 'device_limit' || r.failure.code === 'browser_off') c.ended = true;
    this.render();
    const input = this.env.root.querySelector<HTMLInputElement>('#res-code');
    if (input && !c.ended) {
      input.value = '';
      input.focus();
    }
  }

  private async afterPaired(): Promise<void> {
    this.signoutOwed = null;
    this.env.store.forgetPersonal(); // a new device: whatever is saved, and an old sign-out mark, are of a device this browser no longer is
    this.env.store.patch({ paired: true, signoutPending: false, signoutOf: null });
    const gen = this.generation;
    const s = await this.env.api.openSession();
    if (gen !== this.generation) return;
    const outcome = exchangeOutcome(s.ok ? null : s.failure);
    if (outcome === 'ok') {
      this.tab = 'home';
      return this.enter();
    }
    if (outcome === 'pending') return this.show('approval');
    return this.show(outcome === 'offline' ? 'offline' : 'unavailable');
  }

  // ---------------------------------------------------------------- the app frame: header, banner, the section, the bottom bar

  /** A section's frame. It belongs to the generation it was drawn in: after a sign-out, a late answer that reaches it saves nothing, draws
   * nothing and asks for the person no more (review P-L2).
   * RESIDENT-SAME-PERSON-2780: `ask` is the one door of a section to the gate. It says for which device it asks, and once the person is
   * gone it neither sends nor answers; what is saved is read and kept only while it is this person's. */
  private sectionCtx(): SectionCtx {
    const { api, store, bridge } = this.env;
    const gen = this.generation;
    const me = this.me!;
    const id = me.device.id;
    const live = (): boolean => gen === this.generation;
    const ask = <T>(run: () => Promise<Result<T>>): Promise<Result<T>> => new Promise((answer, broken) => {
      if (!live()) return;
      run().then((r) => {
        if (!live()) return;
        if (!r.ok && r.failure.code === PERSON_CHANGED) this.personChanged(id);
        else answer(r);
      }, (e) => { if (live()) broken(e); });
    });
    return {
      lang: this.lang,
      me,
      online: this.banner === null,
      api: { get: (p, b) => ask(() => api.get(p, b, id)), send: (m, p, body, b) => ask(() => api.send(m, p, body, b, id)), image: (p, b) => ask(() => api.image(p, b, id)) },
      saved: {
        read: (k) => (live() && this.savedIs(id) ? store.readPart(k) : null),
        write: (k, v) => {
          if (!live()) return;
          if (this.savedIs(id)) store.writePart(k, v);
          else this.personChanged(id); // never lost without a word (an inquiry waits there to be sent)
        },
      },
      t: (w) => pick(this.lang, w),
      go: (tab) => { if (live()) this.go(tab); },
      rerender: () => { if (live()) this.render(); },
      refreshMe: () => (live() ? this.refreshMe() : Promise.resolve()),
      generation: gen,
      setLang: (l) => this.setLang(l),
      signout: () => (live() ? this.signout() : Promise.resolve(true)),
      update: this.offer,
      installUpdate: () => this.installUpdate(),
      appVersion: appVersionOf(bridge),
    };
  }

  /** A new generation: the person is gone (a sign-out, a device the gate ended) - every section forgets what it holds of them, and the
   * first screen the number they typed to sign in. */
  private newGeneration(): void {
    this.generation += 1;
    this.leave(true);
    this.phone = '';
  }

  /** The frame no longer draws the tab drawn last (or, `ended`, the person is gone: every section hears it). A section's clean-up never
   * breaks the frame. */
  private leave(ended: boolean): void {
    for (const s of sections()) {
      if (!ended && s.id !== this.drawn) continue;
      try {
        s.leave?.(ended);
      } catch {
        // a broken clean-up is the section's own matter
      }
    }
    this.drawn = '';
  }

  private go(tab: string): void {
    this.tab = tab;
    this.env.store.patch({ tab });
    this.render();
    this.env.root.ownerDocument.defaultView?.scrollTo(0, 0); // the document scrolls (styles.css): a new tab starts at its top
  }

  private async refreshMe(): Promise<void> {
    const gen = this.generation;
    const r = await this.env.api.me();
    if (gen !== this.generation) return; // asked before a sign-out: dropped, never kept
    if (r.ok) {
      const same = this.who === r.value.device.id;
      this.here(r.value);
      this.env.api.useTimeouts(r.value.timeouts);
      if (!same || this.savedIs(this.who)) this.env.store.patch({ me: r.value }); // never over a person another tab signed in since
    } else {
      const outcome = exchangeOutcome(r.failure);
      if (outcome === 'signedOut') return this.gone();
      if (outcome === 'early') return this.early(r.failure);
    }
    this.render();
  }

  /** Sign-out: the person is forgotten in this browser at once, with or without a connection; the gate is told now, or at the next
   * start, return of the connection or pairing (security review L2). Until it has heard it, home never opens again. The request to the
   * gate leaves first and does not depend on the storage (P-L1); a new generation drops every answer still on its way (P-L2). */
  private async signout(): Promise<boolean> {
    this.newGeneration();
    const gen = this.generation;
    const of = this.who;
    this.signoutOwed = of;
    const told = this.flushSignout();
    if (this.forgetSaved(of)) this.env.store.patch({ signoutPending: true, signoutOf: of });
    this.me = null;
    this.banner = null;
    this.tab = 'home';
    this.show('loading');
    await told;
    if (gen !== this.generation) return true;
    await (this.link ? this.toFirst() : Promise.resolve(this.show('needLink')));
    return true;
  }

  private unitLines(me: Me, building: string | null = null): string {
    // a building named by the drawn section: its own cards' units only (when the number has a card there)
    const there = building ? me.cards.filter((c) => c.building === building) : [];
    const cards = there.length ? there : me.cards;
    const buildings = new Set(cards.map((c) => c.building));
    // TENANTS-MULTI-UNIT: every unit of every card (the home unit first), each once
    return cards.flatMap((c) => cardUnits(this.lang, c).map((unit) => {
      return buildings.size > 1 ? `${c.building} · ${unit}` : unit;
    })).filter((x, i, all) => all.indexOf(x) === i).join(' · ');
  }

  private appFrame(): HTMLElement {
    const me = this.me!;
    const tabs = tabsFor(me);
    const current = tabs.find((s) => s.id === this.tab) ?? tabs[0];
    if (this.drawn && this.drawn !== current?.id) this.leave(false);
    this.drawn = current?.id ?? '';
    let body: Node;
    try {
      body = current ? current.render(this.sectionCtx()) : h('div', null);
    } catch {
      body = h('p', { class: 'refusal' }, this.t('failedAction'));
    }
    // TENANTS-COMMITTEE-BUILDING-PICKER-2750 (security review P1): a section that acts in one building of several names it in the
    // header (committee mode: the picked building), with that building's units; asked after the section drew its screen
    let named: string | null = null;
    try {
      named = current?.heading?.() ?? null;
    } catch {
      named = null;
    }
    const building = named ?? me.cards[0]?.building ?? this.face?.building ?? this.pageName();
    const header = h('header', { class: 'top' },
      h('div', { class: 'who' },
        this.face?.organization ? h('p', { class: 'org' }, this.face.organization) : null,
        h('h1', { attrs: { tabindex: -1 } }, building),
        h('p', { class: 'units' }, this.unitLines(me, named))));
    const savedAt = this.banner ? this.env.store.read().savedAt : null;
    const banner = this.banner ? h('div', { class: `banner ${this.banner}`, attrs: { role: 'status', 'data-banner': this.banner } },
      icon(this.banner === 'offline' ? ICONS.offline : ICONS.refresh),
      h('span', { class: 'grow' }, this.t(this.banner === 'offline' ? 'bannerOffline' : 'bannerUpdating'),
        savedAt ? h('small', null, this.t('savedAt', { when: dateText(this.lang, savedAt, true) })) : null),
      h('button', { class: 'btn small soft', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: () => void this.retry() } }, this.t('retry'))) : null;
    const nav = tabs.length > 1 ? h('nav', { class: 'tabs', attrs: { 'aria-label': this.t('tabs') } },
      ...tabs.map((s) => h('button', {
        class: 'tab', attrs: { type: 'button', 'data-tab': s.id, 'aria-current': s.id === current?.id ? 'page' : null },
        on: { click: () => this.go(s.id) },
      }, h('span', { class: 'tab-ic' }, icon(s.icon)), h('span', { class: 'tab-label' }, pick(this.lang, s.label))))) : null;
    // a tab of its own: another tab is drawn anew in its place, the same tab in place
    return h('div', { class: 'frame' }, header, banner, h('main', { class: 'content', attrs: { 'data-key': current?.id } }, body), nav);
  }

  private updateRequired(): HTMLElement {
    const offer = this.offer!;
    return h('main', { class: 'screen center', attrs: { 'data-screen': 'update-required' } },
      h('div', { class: 'mark' }, icon(ICONS.download, 'ic big')),
      h('h1', { attrs: { tabindex: -1 } }, this.t('updateRequiredTitle')),
      h('p', { class: 'lead' }, this.t('updateRequiredBody', { version: offer.version })),
      h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'update' }, on: { click: () => this.installUpdate() } }, this.t('updateAction')));
  }

  private installUpdate(): void {
    try {
      this.env.bridge?.installUpdate?.();
    } catch {
      // the app shows its own failure
    }
  }
}
