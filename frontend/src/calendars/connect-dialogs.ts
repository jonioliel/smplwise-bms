import { LitElement, html, nothing, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-icon';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-dialog';
import '../components/sw-toggle';
import { describeError, resourceUrl } from '../api/client';
import {
  cardOf, serverProviderOf, type AuthorizeStart, type Calendar, type CalendarsApi, type Connection, type ExtCalendar, type Feed, type ProviderCard,
} from '../api/calendars';
import {
  FEED_REMOTE_CONFIRM_HE, FEED_REMOTE_LOCAL_ONLY_HE, clientIdOk, directionsFor, feedDetailHe, feedExpiry, feedMaxAgeHe, feedRemoteNeedsConfirm, feedRemoteView,
  firstStep, pasteLooksRight,
} from './connect-model';
import { PROVIDER_LABEL } from './model';
import { calCss } from './styles';
import { PageLookController } from '../design/page-look';
import { tr } from '../i18n/msg/calendars';

/** What the dialog is for: connecting / re-authorising one provider, binding calendars of a connection, or the outgoing iCal feeds. */
export type ConnectMode = { kind: 'connect'; card: ProviderCard; conn: Connection | null } | { kind: 'bind'; conn: Connection } | { kind: 'feeds' };

const DIR_HE: Record<string, string> = { import: tr('ייבוא ל־Arx'), export: tr('ייצוא מ־Arx'), two_way: tr('דו־כיווני (יומן ייעודי)') };
const DETAIL_HE: Record<string, string> = { busy: tr('"תפוס" בלבד'), titles: tr('כותרות'), details: tr('כותרות והערות') };

/**
 * CALCONNECT-2330: the connect flow of הגדרות › חיבורי יומן. Arx never creates an account or keeps a password: the owner registers HIS
 * OWN app at the provider (the steps are listed), pastes its client id (and Google's secret), then approves in his own browser.
 * Google: a new tab opens Google's consent page; afterwards the browser lands on http://127.0.0.1:8749/ (a page that does not load) and
 * the owner pastes that address here. Microsoft: a short code for microsoft.com/devicelogin, approved on any phone or computer; this
 * dialog asks the server every few seconds. iCal: the secret address of the calendar. Binding: a provider calendar to an Arx calendar
 * (owner answer 17: needs the connect permission AND an edit role in that calendar - the server checks). Feeds: secret-address iCal
 * feeds of chosen calendars; the address is shown once. CAL-FEED-REVIEW-2351 round 14: per feed its expiry and "חידוש קישור" (a new
 * address with the current default expiry), and - for an administrator or the creator who manages every calendar of the feed - the
 * "גישה מרחוק" toggle; turning it on asks first and names the consequence; a feed open from outside is busy-only (the server enforces
 * both); on the remote channel the toggle is locked with the reason (the server allows the switch from a local session only).
 */
@customElement('cal-connect-dialog')
export class CalConnectDialog extends LitElement {
  protected readonly pageLook = new PageLookController(this); // the page's scheme / skin on the host (SW-TOGGLE-LTR-2640)
  static styles = [calCss, css`
    :host { display: contents; }
    .dlg { display: flex; flex-direction: column; gap: 12px; min-inline-size: 0; }
    .dlg p { margin: 0; color: var(--sw-text); font-size: var(--sw-fs-sm); }
    ol { margin: 0; padding-inline-start: 20px; display: grid; gap: 4px; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .code { font-size: var(--sw-fs-2xl); font-weight: var(--sw-fw-bold); letter-spacing: 0.12em; color: var(--sw-heading); text-align: center; padding: 10px; border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2); user-select: all; }
    .err { background: var(--sw-danger-soft); color: var(--sw-danger-text); padding: 8px 12px; border-radius: var(--sw-r-md); font-size: var(--sw-fs-sm); }
    textarea.inp { min-block-size: 72px; padding-block: 8px; resize: vertical; }
    .list { display: grid; gap: 6px; max-block-size: 220px; overflow: auto; }
    .item { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .check { display: flex; align-items: center; gap: 8px; font-size: var(--sw-fs-sm); color: var(--sw-heading); }
    .url { font-size: var(--sw-fs-xs); word-break: break-all; padding: 8px 10px; border-radius: var(--sw-r-md); background: var(--sw-surface-2); user-select: all; }
    a.btn { text-decoration: none; }
    .fine { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .feed { flex-wrap: wrap; }
    .feed .what { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; flex: 1 1 160px; }
    .feed .exp.bad { color: var(--sw-danger-text); }
    .feed .rem { display: inline-flex; align-items: center; gap: 6px; font-size: var(--sw-fs-xs); color: var(--sw-text-2, var(--sw-text)); }
    .confirm { display: flex; flex-direction: column; gap: 8px; }
    .confirm .acts { display: flex; gap: 8px; flex-wrap: wrap; }
  `];

  @property({ attribute: false }) api: CalendarsApi | null = null;
  @property({ attribute: false }) mode: ConnectMode | null = null;
  @property({ attribute: false }) cals: Calendar[] = [];
  @property({ attribute: false }) feedsEnabled = true;

  @state() private step: 'client' | 'feed' | 'auth' | 'done' = 'client';
  @state() private conn: Connection | null = null;
  @state() private busy = false;
  @state() private error = '';
  @state() private label = '';
  @state() private scope: 'read' | 'read_write' = 'read_write';
  @state() private clientId = '';
  @state() private clientSecret = '';
  @state() private tenant = 'common';
  @state() private feedUrl = '';
  @state() private start: AuthorizeStart | null = null;
  @state() private pasted = '';
  @state() private pollState = '';
  @state() private ext: ExtCalendar[] | null = null;
  @state() private bExt = '';
  @state() private bCal = '';
  @state() private bDir: 'import' | 'export' | 'two_way' = 'import';
  @state() private bDetail: 'busy' | 'titles' | 'details' = 'titles';
  @state() private bDedicated = false;
  @state() private feeds: Feed[] | null = null;
  @state() private fCals: string[] = [];
  @state() private fDetail: 'busy' | 'titles' = 'busy';
  @state() private shownUrl = '';
  /** round 14: false on the remote channel (the server refuses the remote switch there) */
  @state() private feedsLocal = true;
  @state() private feedMaxAge: number | null = null;
  /** round 14 (2A): the feed whose remote access waits for the confirmation */
  @state() private confirmRemote = '';
  private pollTimer = 0;
  private opened: ConnectMode | null = null;

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.pollTimer);
  }

  protected willUpdate(): void {
    if (this.mode === this.opened) return;
    this.opened = this.mode;
    clearTimeout(this.pollTimer);
    Object.assign(this, { error: '', busy: false, start: null, pasted: '', pollState: '', ext: null, feeds: null, shownUrl: '', clientSecret: '', confirmRemote: '' });
    const m = this.mode;
    if (!m) return;
    if (m.kind === 'connect') {
      this.conn = m.conn;
      this.step = firstStep(m.card, m.conn);
      this.label = m.conn?.label ?? '';
      this.scope = m.card === 'ical' ? 'read' : ((m.conn?.scope as 'read' | 'read_write') ?? 'read_write');
      this.tenant = m.conn?.setup?.tenant ?? 'common';
      if (this.step === 'auth') void this.authorize();
    } else if (m.kind === 'bind') {
      this.conn = m.conn;
      const dirs = directionsFor(m.conn);
      this.bDir = dirs[0];
      this.bDetail = cardOf(m.conn.provider) === 'ical' ? 'titles' : 'busy';
      void this.loadExt(m.conn.id);
    } else {
      void this.loadFeeds();
    }
  }

  private close(msg = ''): void {
    clearTimeout(this.pollTimer);
    const m = this.mode;
    if (m?.kind === 'connect' && this.conn && this.step === 'auth' && this.api) void this.api.authorizeCancel(this.conn.id).catch(() => undefined);
    this.dispatchEvent(new CustomEvent('cal-dialog-done', { detail: { message: msg }, bubbles: true, composed: true }));
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.error = '';
    this.busy = true;
    try {
      await fn();
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private get api_(): CalendarsApi {
    return this.api as CalendarsApi;
  }

  // ---------------------------------------------------------------- connect
  private async ensureConn(card: ProviderCard): Promise<Connection> {
    if (this.conn) return this.conn;
    const label = this.label.trim() || PROVIDER_LABEL[card];
    const made = await this.api_.createConnection({ provider: serverProviderOf(card), label, scope: card === 'ical' ? 'read' : this.scope });
    this.conn = made.connection;
    return made.connection;
  }

  private saveClient(card: ProviderCard): Promise<void> {
    return this.run(async () => {
      const c = await this.ensureConn(card);
      const body: { client_id: string; client_secret?: string; tenant?: string } = { client_id: this.clientId.trim() };
      if (this.clientSecret) body.client_secret = this.clientSecret;
      if (card === 'microsoft') body.tenant = this.tenant.trim() || 'common';
      this.conn = (await this.api_.putClient(c.id, body)).connection;
      this.clientSecret = '';
      this.step = 'auth';
      await this.authorize();
    });
  }

  private saveFeed(): Promise<void> {
    return this.run(async () => {
      const c = await this.ensureConn('ical');
      this.conn = (await this.api_.putFeedUrl(c.id, this.feedUrl.trim())).connection;
      this.feedUrl = '';
      this.close(tr('מנוי ה־iCal נשמר. עכשיו אפשר לשייך אותו ליומן.'));
    });
  }

  private async authorize(): Promise<void> {
    if (!this.conn) return;
    const id = this.conn.id;
    await this.run(async () => {
      this.start = await this.api_.authorize(id);
      if (this.start.flow === 'device') this.schedulePoll(this.start.interval);
    });
  }

  private schedulePoll(sec: number): void {
    clearTimeout(this.pollTimer);
    this.pollTimer = window.setTimeout(() => void this.poll(), Math.max(1, sec) * 1000);
  }

  private async poll(): Promise<void> {
    if (!this.conn || this.mode?.kind !== 'connect') return;
    try {
      const r = await this.api_.authorizePoll(this.conn.id);
      this.pollState = r.state;
      if (r.state === 'connected') {
        this.step = 'done';
        this.close(tr('{name} חובר. עכשיו אפשר לשייך יומנים.', { name: PROVIDER_LABEL.microsoft }));
      } else if (r.state === 'pending' || r.state === 'slow_down') {
        this.schedulePoll(r.interval ?? 5);
      }
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private complete(): Promise<void> {
    return this.run(async () => {
      if (!this.conn) return;
      const r = await this.api_.authorizeComplete(this.conn.id, this.pasted.trim());
      if (r.state === 'connected') {
        this.step = 'done';
        this.close(tr('{name} חובר. עכשיו אפשר לשייך יומנים.', { name: PROVIDER_LABEL.google }));
      }
    });
  }

  private connectBody(card: ProviderCard) {
    const name = PROVIDER_LABEL[card];
    if (this.step === 'feed') {
      return html`<div class="dlg" data-connect-step="feed">
        <p>${tr('מדביקים את הכתובת הסודית של היומן (iCal / ICS) מאפליקציית היומן. הכתובת נשמרת מוצפנת ולא מוצגת שוב. קריאה בלבד: Arx לא כותב ליומן הזה.')}</p>
        ${this.conn ? nothing : html`<div class="fld"><label for="cl">${tr('שם')}</label><input id="cl" class="inp" maxlength="80" placeholder=${tr('למשל: חגים ומועדים')} .value=${this.label}
          @input=${(e: Event) => (this.label = (e.target as HTMLInputElement).value)}></div>`}
        <div class="fld"><label for="fu">${tr('כתובת')}</label><input id="fu" class="inp ltr" dir="ltr" inputmode="url" autocomplete="off" spellcheck="false" placeholder=${tr('https://… או webcal://…')}
          data-feed-url .value=${this.feedUrl} @input=${(e: Event) => (this.feedUrl = (e.target as HTMLInputElement).value)}></div>
        <p class="fine">${tr('רק https לכתובת ציבורית, פורט 443. כתובת ברשת הביתית נחסמת.')}</p>
        ${this.error ? html`<div class="err" role="alert" data-connect-error>${this.error}</div>` : nothing}</div>
        <button slot="footer" type="button" class="btn" @click=${() => this.close()}>${tr('ביטול')}</button>
        <button slot="footer" type="button" class="btn pri" data-connect-save ?disabled=${this.busy || this.feedUrl.trim().length < 10} @click=${() => void this.saveFeed()}>${tr('שמירה')}</button>`;
    }
    if (this.step === 'client') {
      const ok = clientIdOk(card, this.clientId);
      const needSecret = card === 'google' && !this.conn?.setup?.client_secret_set;
      return html`<div class="dlg" data-connect-step="client">
        <p>${tr('Arx לא יוצר חשבון ולא שומר סיסמה. יוצרים אפליקציה משלך אצל {name} ומדביקים כאן את פרטיה:', { name })}</p>
        ${card === 'google' ? html`<ol><li>${tr('פרויקט ב־Google Cloud והפעלת Google Calendar API')}</li><li>${tr('מסך הסכמה (OAuth consent) והוספת עצמך כמשתמש בדיקה')}</li>
          <li>${tr('OAuth client מסוג')} <b>Desktop app</b></li><li>${tr('מדביקים כאן את Client ID ואת Client secret')}</li></ol>`
          : html`<ol><li>${tr('רישום אפליקציה ב־Microsoft Entra')}</li><li>${tr('ב־Authentication: להפעיל')} <b>Allow public client flows</b></li>
          <li>${tr('הרשאת Microsoft Graph מסוג Delegated: Calendars.ReadWrite (או Calendars.Read)')}</li><li>${tr('מדביקים כאן את Application (client) ID')}</li></ol>`}
        ${this.conn ? nothing : html`<div class="fld"><label for="cl">${tr('שם')}</label><input id="cl" class="inp" maxlength="80" placeholder=${tr('למשל: היומן של המשרד')} .value=${this.label}
          @input=${(e: Event) => (this.label = (e.target as HTMLInputElement).value)}></div>
          <div class="fld"><span class="lbl">${tr('הרשאה')}</span><sw-segmented radio label=${tr('הרשאה')} value=${this.scope} @change=${(e: CustomEvent<SegmentedChange>) => (this.scope = e.detail.value as 'read_write' | 'read')}
            .options=${(['read_write', 'read'] as const).map((v) => ({ value: v, label: v === 'read' ? tr('קריאה בלבד') : tr('קריאה וכתיבה'), attrs: { 'data-scope': v } }))}></sw-segmented></div>`}
        <div class="fld"><label for="ci">Client ID</label><input id="ci" class="inp ltr" dir="ltr" autocomplete="off" spellcheck="false" data-client-id .value=${this.clientId}
          @input=${(e: Event) => (this.clientId = (e.target as HTMLInputElement).value)}></div>
        ${card === 'google' ? html`<div class="fld"><label for="cs">Client secret</label><input id="cs" class="inp ltr" dir="ltr" type="password" autocomplete="off" data-client-secret
          placeholder=${this.conn?.setup?.client_secret_set ? tr('נשמר (להחלפה מקלידים חדש)') : ''} .value=${this.clientSecret}
          @input=${(e: Event) => (this.clientSecret = (e.target as HTMLInputElement).value)}></div>`
          : html`<div class="fld"><label for="tn">${tr('ספרייה')}</label><input id="tn" class="inp ltr" dir="ltr" autocomplete="off" spellcheck="false" data-tenant .value=${this.tenant}
          @input=${(e: Event) => (this.tenant = (e.target as HTMLInputElement).value)}></div><p class="fine">${tr('common מתאים לרוב החשבונות; ארגון יכול לשים את מזהה הספרייה שלו.')}</p>`}
        ${this.clientId && !ok ? html`<p class="fine" data-client-hint>${card === 'google' ? tr('מזהה של Google נגמר ב־.apps.googleusercontent.com') : tr('מזהה של Microsoft הוא GUID (8-4-4-4-12)')}</p>` : nothing}
        ${this.error ? html`<div class="err" role="alert" data-connect-error>${this.error}</div>` : nothing}</div>
        <button slot="footer" type="button" class="btn" @click=${() => this.close()}>${tr('ביטול')}</button>
        <button slot="footer" type="button" class="btn pri" data-connect-save ?disabled=${this.busy || !ok || (needSecret && !this.clientSecret)} @click=${() => void this.saveClient(card)}>${tr('שמירה והמשך')}</button>`;
    }
    const s = this.start;
    if (s?.flow === 'device') {
      const ended = this.pollState === 'denied' || this.pollState === 'expired';
      return html`<div class="dlg" data-connect-step="device">
        <p>${tr('פותחים בכל מחשב או טלפון את')} <a href=${s.verification_url} target="_blank" rel="noopener noreferrer" class="ltr" dir="ltr">${s.verification_url.replace('https://', '')}</a>, ${tr('מקלידים את הקוד ומאשרים בחשבון שלך:')}</p>
        <div class="code ltr" dir="ltr" data-user-code>${s.user_code}</div>
        <p class="fine" role="status" data-poll-state=${this.pollState || 'waiting'}>${this.pollState === 'denied' ? tr('האישור נדחה אצל Microsoft.') : this.pollState === 'expired' ? tr('תוקף הקוד פג.') : tr('ממתינים לאישור…')}</p>
        ${this.error ? html`<div class="err" role="alert" data-connect-error>${this.error}</div>` : nothing}</div>
        <button slot="footer" type="button" class="btn" @click=${() => this.close()}>${tr('ביטול')}</button>
        ${ended || this.error ? html`<button slot="footer" type="button" class="btn pri" data-connect-retry @click=${() => { this.pollState = ''; void this.authorize(); }}>${tr('קוד חדש')}</button>` : nothing}
        <button slot="footer" type="button" class="btn sm" data-change-client @click=${() => { clearTimeout(this.pollTimer); this.step = 'client'; }}>${tr('פרטי הלקוח')}</button>`;
    }
    return html`<div class="dlg" data-connect-step="paste">
      <p>${tr('1. פותחים את מסך האישור של Google ומאשרים את כל ההרשאות.')}</p>
      ${s?.flow === 'paste' ? html`<a class="btn pri" href=${s.authorize_url} target="_blank" rel="noopener noreferrer" data-open-consent><sw-icon name="link" size="14"></sw-icon>${tr('פתיחת מסך האישור של Google')}</a>` : html`<div class="spin" role="status" aria-label=${tr('טוען')}></div>`}
      <p>${tr('2. אחרי האישור הדפדפן יעבור לכתובת שמתחילה ב־')}<span class="ltr" dir="ltr">http://127.0.0.1:8749/</span> ${tr('ויראה שגיאה - זה תקין. מעתיקים את כל הכתובת משורת הכתובת ומדביקים כאן:')}</p>
      <textarea class="inp ltr" dir="ltr" spellcheck="false" autocomplete="off" aria-label=${tr('הכתובת שהדפדפן הגיע אליה')} data-paste .value=${this.pasted}
        @input=${(e: Event) => (this.pasted = (e.target as HTMLTextAreaElement).value)}></textarea>
      <p class="fine">${tr('הקוד בכתובת טוב לפעם אחת ולעשר דקות, ושייך רק לבקשה הזו.')}</p>
      ${this.error ? html`<div class="err" role="alert" data-connect-error>${this.error}</div>` : nothing}</div>
      <button slot="footer" type="button" class="btn" @click=${() => this.close()}>${tr('ביטול')}</button>
      <button slot="footer" type="button" class="btn sm" data-change-client @click=${() => (this.step = 'client')}>${tr('פרטי הלקוח')}</button>
      <button slot="footer" type="button" class="btn pri" data-connect-finish ?disabled=${this.busy || !pasteLooksRight(this.pasted)} @click=${() => void this.complete()}>${tr('סיום')}</button>`;
  }

  // ---------------------------------------------------------------- bind
  private async loadExt(id: string): Promise<void> {
    await this.run(async () => {
      this.ext = (await this.api_.connectionCalendars(id)).calendars;
      this.bExt = this.ext.find((c) => c.is_primary)?.id_ref ?? this.ext[0]?.id_ref ?? '';
    });
  }

  private editable(): Calendar[] {
    return this.cals.filter((c) => !c.archived && (c.my_role === 'edit' || c.my_role === 'manage'));
  }

  private saveBinding(): Promise<void> {
    return this.run(async () => {
      if (!this.conn) return;
      await this.api_.putBinding(this.bCal, { connection_id: this.conn.id, external_calendar_ref: this.bExt, direction: this.bDir, detail: this.bDetail, dedicated: this.bDir === 'two_way' ? true : this.bDedicated });
      this.close(tr('השיוך נשמר; הסנכרון יתחיל בסבב הקרוב.'));
    });
  }

  private unbind(calendarId: string): Promise<void> {
    return this.run(async () => {
      await this.api_.putBinding(calendarId, { connection_id: null });
      this.close(tr('השיוך הוסר; האירועים ב־Arx נשארים.'));
    });
  }

  private bindBody(conn: Connection) {
    const dirs = directionsFor(conn);
    const ext = this.ext ?? [];
    const cur = ext.find((e) => e.id_ref === this.bExt);
    const writeBlocked = this.bDir !== 'import' && cur && !cur.can_write;
    const mine = this.editable();
    return html`<div class="dlg" data-bind-dialog>
      ${conn.bindings.length ? html`<div class="list">${conn.bindings.map((b) => html`<div class="item" data-bound=${b.calendar_id}><span class="grow ell">${this.cals.find((c) => c.id === b.calendar_id)?.name ?? tr('יומן')}</span>
        <span class="chip">${DIR_HE[b.direction] ?? b.direction}</span><button type="button" class="btn sm bad" data-unbind ?disabled=${this.busy} @click=${() => void this.unbind(b.calendar_id)}>${tr('הסרה')}</button></div>`)}</div>` : nothing}
      ${this.ext === null && !this.error ? html`<div class="spin" role="status" aria-label=${tr('טוען')}></div>` : html`
      <div class="fld"><label for="be">${tr('יומן אצל {name}', { name: PROVIDER_LABEL[cardOf(conn.provider)] })}</label><select id="be" class="inp" data-bind-ext @change=${(e: Event) => (this.bExt = (e.target as HTMLSelectElement).value)}>
        ${ext.map((e) => html`<option value=${e.id_ref} ?selected=${e.id_ref === this.bExt}>${e.name}${e.can_write ? '' : ` (${tr('קריאה בלבד')})`}</option>`)}</select></div>
      <div class="fld"><label for="bc">${tr('יומן ב־Arx')}</label><select id="bc" class="inp" data-bind-cal @change=${(e: Event) => (this.bCal = (e.target as HTMLSelectElement).value)}>
        <option value="" ?selected=${!this.bCal}>${tr('בחירה…')}</option>${mine.map((c) => html`<option value=${c.id} ?selected=${c.id === this.bCal}>${c.name}</option>`)}</select></div>
      ${mine.length ? nothing : html`<p class="fine" data-bind-none>${tr('אין יומן שיש לך בו הרשאת עריכה. שיוך דורש חיבור יומנים וגם עריכה ביומן.')}</p>`}
      <div class="fld"><span class="lbl">${tr('כיוון')}</span><sw-segmented radio label=${tr('כיוון')} value=${this.bDir} @change=${(e: CustomEvent<SegmentedChange>) => (this.bDir = e.detail.value as typeof this.bDir)}
        .options=${dirs.map((d) => ({ value: d, label: DIR_HE[d], attrs: { 'data-dir': d } }))}></sw-segmented></div>
      <div class="fld"><span class="lbl">${tr('מה עובר')}</span><sw-segmented radio label=${tr('מה עובר')} value=${this.bDetail} @change=${(e: CustomEvent<SegmentedChange>) => (this.bDetail = e.detail.value as typeof this.bDetail)}
        .options=${(['busy', 'titles', 'details'] as const).map((d) => ({ value: d, label: DETAIL_HE[d], attrs: { 'data-detail': d } }))}></sw-segmented></div>
      ${this.bDir === 'two_way' ? html`<p class="fine" data-two-way-note>${tr('דו־כיווני רק ליומן שנוצר עבור Arx (לא יומן אישי). שינויים מבחוץ מתקבלים; התנגשות שומרת את שתי ההזמנות ומסמנת להחלטה.')}</p>` : nothing}
      ${writeBlocked ? html`<p class="fine" data-bind-readonly>${tr('היומן הזה אצל הספק לקריאה בלבד; אפשר רק ייבוא.')}</p>` : nothing}`}
      ${this.error ? html`<div class="err" role="alert" data-connect-error>${this.error}</div>` : nothing}</div>
      <button slot="footer" type="button" class="btn" @click=${() => this.close()}>${tr('סגירה')}</button>
      <button slot="footer" type="button" class="btn pri" data-bind-save ?disabled=${this.busy || !this.bCal || !this.bExt || !!writeBlocked} @click=${() => void this.saveBinding()}>${tr('שיוך')}</button>`;
  }

  // ---------------------------------------------------------------- feeds
  private async loadFeeds(): Promise<void> {
    await this.run(async () => {
      const r = await this.api_.feeds();
      this.feeds = r.feeds.filter((f) => !f.revoked);
      this.feedsEnabled = r.enabled;
      this.feedsLocal = r.local !== false;
      this.feedMaxAge = r.default_max_age_days ?? null;
    });
  }

  private feedAct(fn: () => Promise<{ feed: Feed; path?: string }>, keepCals = false): Promise<void> {
    return this.run(async () => {
      const r = await fn();
      if (r.path) this.shownUrl = resourceUrl(r.path);
      if (!keepCals) this.fCals = [];
      this.confirmRemote = '';
      const all = await this.api_.feeds();
      this.feeds = all.feeds.filter((f) => !f.revoked);
      this.feedsLocal = all.local !== false;
      this.feedMaxAge = all.default_max_age_days ?? null;
    });
  }

  /** round 14 (2A): ON waits for the confirmation; OFF applies at once. */
  private flipRemote(f: Feed, next: boolean): void {
    if (feedRemoteNeedsConfirm(next)) {
      this.confirmRemote = f.id;
      return;
    }
    void this.feedAct(() => this.api_.setFeedRemote(f.id, false), true);
  }

  private feedRow(f: Feed, names: (ids: string[]) => string) {
    const rv = feedRemoteView(f, this.feedsLocal);
    const exp = feedExpiry(f.expires_at);
    const on = rv.show && (rv.on || this.confirmRemote === f.id);
    return html`<div class="item feed" data-feed=${f.id} data-feed-remote=${f.remote ? 'on' : 'off'}>
      <div class="what"><span class="ell" title=${names(f.calendar_ids)}>${names(f.calendar_ids)}</span>
        <span class="fine exp ${exp.expired ? 'bad' : ''}" data-feed-expiry>${exp.text}</span></div>
      <span class="chip" data-feed-detail-chip=${f.remote ? 'busy-remote' : (f.detail_effective ?? f.detail)}>${feedDetailHe(f)}</span>
      ${rv.show ? html`<span class="rem" title=${rv.locked ? FEED_REMOTE_LOCAL_ONLY_HE : ''}><sw-toggle controlled label=${tr('גישה מרחוק ל{names}', { names: names(f.calendar_ids) })} labelHidden data-feed-remote-toggle
        .checked=${live(on)} ?disabled=${this.busy || rv.locked || !this.feedsEnabled || !!this.confirmRemote}
        @change=${(e: CustomEvent<{ checked: boolean }>) => this.flipRemote(f, e.detail.checked)}></sw-toggle>${tr('מבחוץ')}</span>` : nothing}
      <button type="button" class="btn sm" data-feed-rotate title=${tr('כתובת חדשה עם תוקף חדש; הכתובת הקודמת מפסיקה לעבוד')} ?disabled=${this.busy || !this.feedsEnabled}
        @click=${() => void this.feedAct(() => this.api_.rotateFeed(f.id), true)}>${tr('חידוש קישור')}</button>
      <button type="button" class="btn sm bad" data-feed-revoke ?disabled=${this.busy} @click=${() => void this.feedAct(() => this.api_.revokeFeed(f.id), true)}>${tr('ביטול')}</button></div>`;
  }

  private remoteConfirm() {
    const f = (this.feeds ?? []).find((x) => x.id === this.confirmRemote);
    if (!f) return nothing;
    return html`<div class="note warn confirm" role="alertdialog" aria-label=${tr('פתיחת הפיד לגישה מרחוק')} data-feed-remote-confirm>
      <b>${tr('לפתוח את הפיד לגישה מרחוק?')}</b><span>${FEED_REMOTE_CONFIRM_HE}</span>
      <div class="acts"><button type="button" class="btn sm pri" data-feed-remote-yes ?disabled=${this.busy}
        @click=${() => void this.feedAct(() => this.api_.setFeedRemote(f.id, true), true)}>${tr('כן, לפתוח מבחוץ')}</button>
        <button type="button" class="btn sm" data-feed-remote-no ?disabled=${this.busy} @click=${() => (this.confirmRemote = '')}>${tr('ביטול')}</button></div></div>`;
  }

  private feedsBody() {
    const mine = this.editable();
    const names = (ids: string[]) => ids.map((id) => this.cals.find((c) => c.id === id)?.name ?? tr('יומן')).join(', ');
    return html`<div class="dlg" data-feeds-dialog>
      <p>${tr('פיד iCal יוצא: כתובת סודית שאפליקציית יומן נרשמת אליה (קריאה בלבד). עוברים רק אירועים מאושרים, כ"תפוס" או עם כותרת; לעולם לא הערות או פרטי אורחים.')}</p>
      ${!this.feedsEnabled ? html`<div class="note warn" data-feeds-off>${tr('פידים כבויים. מפעילים בהגדרות היומנים.')}</div>` : nothing}
      ${this.shownUrl ? html`<div class="note" data-feed-url-once><div class="grow"><b>${tr('הכתובת מוצגת פעם אחת בלבד')}</b><div class="url ltr" dir="ltr">${this.shownUrl}</div>
        <span class="fine">${tr('עובדת רק במקום שבו Arx נגיש לאפליקציית היומן.')}</span></div></div>` : nothing}
      ${this.remoteConfirm()}
      ${!this.feedsLocal && (this.feeds ?? []).some((f) => f.can_remote) ? html`<div class="note" data-feed-remote-local-only>${FEED_REMOTE_LOCAL_ONLY_HE}</div>` : nothing}
      ${this.feeds === null && !this.error ? html`<div class="spin" role="status" aria-label=${tr('טוען')}></div>` : html`<div class="list">${(this.feeds ?? []).map((f) => this.feedRow(f, names))}
        ${(this.feeds ?? []).length ? nothing : html`<p class="fine" data-feeds-empty>${tr('אין פידים.')}</p>`}</div>`}
      ${(this.feeds ?? []).length && this.feedMaxAge !== null ? html`<p class="fine" data-feed-renew-hint>${tr('"חידוש קישור" נותן כתובת חדשה בתוקף {age}; הכתובת הקודמת מפסיקה לעבוד ויש לעדכן אותה באפליקציית היומן.', { age: feedMaxAgeHe(this.feedMaxAge) })}</p>` : nothing}
      ${this.feedsEnabled ? html`<div class="list" role="group" aria-label=${tr('יומנים לפיד חדש')}>${mine.map((c) => html`<label class="check"><input type="checkbox" data-feed-cal=${c.id} .checked=${this.fCals.includes(c.id)}
        @change=${(e: Event) => (this.fCals = (e.target as HTMLInputElement).checked ? [...this.fCals, c.id] : this.fCals.filter((x) => x !== c.id))}>${c.name}</label>`)}</div>
        <sw-segmented radio label=${tr('מה עובר')} value=${this.fDetail} @change=${(e: CustomEvent<SegmentedChange>) => (this.fDetail = e.detail.value as typeof this.fDetail)}
          .options=${(['busy', 'titles'] as const).map((d) => ({ value: d, label: DETAIL_HE[d], attrs: { 'data-feed-detail': d } }))}></sw-segmented>` : nothing}
      ${this.error ? html`<div class="err" role="alert" data-connect-error>${this.error}</div>` : nothing}</div>
      <button slot="footer" type="button" class="btn" @click=${() => this.close()}>${tr('סגירה')}</button>
      ${this.feedsEnabled ? html`<button slot="footer" type="button" class="btn pri" data-feed-create ?disabled=${this.busy || !this.fCals.length}
        @click=${() => void this.feedAct(() => this.api_.createFeed(this.fCals, this.fDetail))}>${tr('פיד חדש')}</button>` : nothing}`;
  }

  render() {
    const m = this.mode;
    if (!m) return nothing;
    if (m.kind === 'bind') {
      return html`<sw-dialog open heading=${`${tr('שיוך יומנים')} · ${PROVIDER_LABEL[cardOf(m.conn.provider)]}`} data-cal-dialog="bind" @close=${() => this.close()}>${this.bindBody(this.conn ?? m.conn)}</sw-dialog>`;
    }
    if (m.kind === 'feeds') return html`<sw-dialog open heading=${tr('פידים יוצאים (iCal)')} data-cal-dialog="feeds" @close=${() => this.close()}>${this.feedsBody()}</sw-dialog>`;
    const reauth = m.conn?.state === 'needs_reauth';
    const heading = `${reauth ? tr('הרשאה מחדש') : tr('חיבור')} · ${PROVIDER_LABEL[m.card]}`;
    return html`<sw-dialog open heading=${heading} data-cal-dialog="connect" data-card=${m.card} @close=${() => this.close()}>${this.connectBody(m.card)}</sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'cal-connect-dialog': CalConnectDialog;
  }
}
