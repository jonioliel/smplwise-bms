import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-toggle';
import '../components/sw-icon';
import '../components/sw-state-panel';
import { describeError } from '../api/client';
import { isApi, session } from '../api/session';
import { isFramed } from './register';
import {
  currentSubscription,
  endpointHash,
  getPrefs,
  listSubscriptions,
  pushSupport,
  rotateKey,
  putPrefs,
  sendTest,
  serviceName,
  subscribeThisDevice,
  unsubscribeThisDevice,
  deleteSubscription,
  type PushCategory,
  type PushPrefs,
  type PushSubscriptionRow,
  type PushSupport,
} from './push';
import { dateInputLang, dayTimeText } from '../api/day-format';
import { tr } from '../i18n/msg/misc';
import '../screens/presence-opt-out'; // WHOIN034-295: the person's own "do not show me on מי במבנה"
import { errLineStyles, ltrStyles, okLineStyles } from '../styles/fragments';
import { ToastController } from '../components/toast-controller';
import { ReadBack } from '../components/read-back';

const CATEGORIES: { id: PushCategory; label: string; detail: string }[] = [
  { id: 'alerts', label: tr('התראות מחוקים'), detail: tr('כל התראה שחוק ב"חוקים והתראות" מעלה: תנועה, חציית קו, אדם, רכב') },
  { id: 'doors', label: tr('דלתות וכניסה'), detail: tr('פתיחה, נעילה ושחרור של דלתות ומנעולים במבנה') },
  { id: 'device_faults', label: tr('תקלות בהתקנים'), detail: tr('מצלמה שאיבדה וידאו, חבלה, דיסק, חיישן שנעלם') },
  { id: 'system', label: tr('בריאות המערכת'), detail: tr('אירועי מערכת של ה־NVR (רשת, התנגשות כתובות, גישה לא חוקית)') },
];

const SUPPORT_TEXT: Record<Exclude<PushSupport, 'ok'>, string> = {
  insecure: tr('התראות Push דורשות חיבור מאובטח (https). פתחו את Arx בכתובת שמתחילה ב־https.'),
  unsupported: tr('הדפדפן הזה אינו תומך בהתראות Push.'),
  ios_install: tr('באייפון ובאייפד ההתראות מגיעות רק לאפליקציה שהותקנה: ב־Safari הקישו שיתוף ← "הוספה למסך הבית", פתחו את Arx מהמסך הבית וחזרו לכאן.'),
  denied: tr('ההתראות חסומות בדפדפן לאתר הזה. שחררו אותן בהגדרות האתר (סמל המנעול ליד הכתובת) ורעננו.'),
  android_shell: tr('אפליקציית Android עדיין לא מקבלת התראות Push. כדי לקבל התראות בטלפון, פתחו את Arx בדפדפן Chrome (או התקינו אותו משם למסך הבית) והפעילו כאן את ההתראות.'),
};

/** CR-008 P3 - הגדרות › התראות: per user. This device's push subscription, which kinds of alert reach the user's
 * devices, quiet hours, a test button and the list of the user's subscribed devices. Every user reaches it; the server
 * only ever sends what the user may see (their camera / area scope). */
@customElement('arx-notifications-settings')
export class ArxNotificationsSettings extends LitElement {
  /** CR-018 (owner 4ב): users have no personal categories or quiet hours - only this device's registration (the administrator decides what is sent). */
  @property({ type: Boolean, attribute: 'devices-only' }) devicesOnly = false;
  /** Rendered inside another screen (the administrator's "ערוצים" section): no page frame of its own. */
  @property({ type: Boolean }) embedded = false;
  @state() private support: PushSupport = 'ok';
  @state() private rows: PushSubscriptionRow[] = [];
  @state() private thisHash: string | null = null;
  @state() private prefs: PushPrefs | null = null;
  @state() private draft: PushPrefs | null = null;
  @state() private busy = false;
  /** CR-CMP2-TOAST-2440 (07:F12): the flash message and its one timer (stopped when the element leaves the page). */
  private readonly toaster = new ToastController(this, { ms: 4000 });
  private get message(): string {
    return this.toaster.text;
  }
  @state() private error = '';
  @state() private loaded = false;
  /** POLISH4-WP8: the first read failed (the list and the preferences are unknown): an error panel with a retry instead of an empty "off" card */
  @state() private loadFailed = false;
  @state() private rotateArmed = false;

  static styles = css`
    .sections {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-inline-size: 760px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 9px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .row:last-child {
      border-block-end: 0;
    }
    .lbl {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-inline-size: 0;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      line-height: 1.55;
      padding-block: 4px 8px;
    }
    .times {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .times input {
      inline-size: 110px;
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      padding-block-start: 10px;
    }
    /* POLISH4-WP8 (owner Q7): the preferences save row stays in view on a phone while the long page scrolls under it - the same look as
       the settings kit's .foot.sticky (styles/settings.ts), kept local because this element does not load the kit */
    @media (max-width: 767px) {
      .foot.sticky {
        position: sticky;
        inset-block-end: var(--sw-s-2);
        z-index: 3;
        padding: 10px var(--sw-s-2);
        border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-solid);
        box-shadow: var(--sw-shadow-3);
      }
    }
    ${okLineStyles}
    ${errLineStyles}
    .dev {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    ${ltrStyles}
    @media (max-width: 767px) {
      .row {
        flex-wrap: wrap;
      }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  /** '' when the data was read, else why it was not. */
  private async load(): Promise<string> {
    this.support = pushSupport();
    if (!isApi()) {
      this.prefs = this.draft = { categories: { alerts: true, doors: true, device_faults: true, system: true }, quiet: { enabled: false, from: '22:00', to: '07:00', allow_critical: true }, updated_at: null };
      this.loaded = true;
      return '';
    }
    try {
      const [subs, prefs] = await Promise.all([listSubscriptions(), this.devicesOnly ? Promise.resolve(null) : getPrefs()]);
      this.rows = subs.subscriptions;
      if (prefs) {
        this.prefs = prefs;
        this.draft = structuredClone(prefs);
      }
      const sub = this.support === 'ok' ? await currentSubscription().catch(() => null) : null;
      this.thisHash = sub ? await endpointHash(sub.endpoint) : null;
      this.error = '';
      this.loadFailed = false;
      this.back.landed();
    } catch (err) {
      this.error = describeError(err);
      this.loadFailed = !this.loaded || this.loadFailed;
    }
    this.loaded = true;
    return this.error;
  }

  /** SCREEN-FIXES-2780: what an action did to this device or the list is announced only with the list that proves it. */
  private readonly back = new ReadBack(this, async () => {
    const failed = await this.load();
    this.error = '';
    return failed;
  });

  private get subscribedHere(): boolean {
    return !!this.thisHash && this.rows.some((r) => r.endpoint_hash === this.thisHash);
  }

  private flash(text: string) {
    this.toaster.show(text);
    this.error = '';
  }

  private async run(fn: () => Promise<void>) {
    this.busy = true;
    this.error = '';
    try {
      await fn();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private enable() {
    return this.run(async () => {
      await subscribeThisDevice();
      await this.back.confirm(() => this.flash(tr('ההתראות הופעלו במכשיר הזה.')), () => this.subscribedHere);
    });
  }

  private disable() {
    return this.run(async () => {
      await unsubscribeThisDevice(this.rows);
      await this.back.confirm(() => this.flash(tr('ההתראות כובו במכשיר הזה.')), () => !this.subscribedHere);
    });
  }

  private removeRow(row: PushSubscriptionRow) {
    return this.run(async () => {
      await deleteSubscription(row.id);
      await this.back.confirm(() => this.flash(tr('המכשיר הוסר.')), () => !this.rows.some((r) => r.id === row.id));
    });
  }

  private test() {
    return this.run(async () => {
      const r = await sendTest();
      this.flash(r.sent ? (r.sent === 1 ? tr('נשלחה התראת בדיקה ל־{n} מכשיר.', { n: r.sent }) : tr('נשלחה התראת בדיקה ל־{n} מכשירים.', { n: r.sent })) : tr('שירות ה־Push לא אישר את המשלוח; ראו את מצב המכשירים למטה.'));
      await this.load();
    });
  }

  private save() {
    const d = this.draft;
    if (!d) return;
    return this.run(async () => {
      this.prefs = await putPrefs({ categories: d.categories, quiet: d.quiet });
      this.draft = structuredClone(this.prefs);
      this.flash(tr('ההעדפות נשמרו.'));
    });
  }

  private rotate() {
    if (!this.rotateArmed) {
      this.rotateArmed = true;
      return;
    }
    this.rotateArmed = false;
    return this.run(async () => {
      const r = await rotateKey();
      await this.back.confirm(() => this.flash(tr('נוצר מפתח חדש; {n} הרשמות הוסרו. מכשירים שמאשרים התראות יירשמו מחדש בפתיחה הבאה של Arx.', { n: r.subscriptions_removed })));
    });
  }

  private renderKey() {
    if (!isApi() || !(session.me?.permissions_installation ?? []).includes('system.configure')) return nothing;
    return html`<sw-card heading=${tr('מפתח ההתראות של ההתקנה')}>
      <div class="note">${tr('מפתח ה־VAPID חותם על כל ההתראות של ההתקנה. החלפה מוחקת את כל ההרשמות של כל המשתמשים; כל מכשיר שמאשר התראות נרשם מחדש בפתיחה הבאה של Arx. רק אם המפתח נחשף (למשל גיבוי של המערכת שיצא מהשליטה).')}</div>
      <div class="foot"><sw-button variant=${this.rotateArmed ? 'danger' : 'secondary'} icon="refresh" data-push-rotate ?disabled=${this.busy} @click=${() => this.rotate()}>${this.rotateArmed ? tr('לחצו שוב לאישור ההחלפה') : tr('החלפת המפתח')}</sw-button></div>
    </sw-card>`;
  }

  private setCat(id: PushCategory, on: boolean) {
    if (!this.draft) return;
    this.draft = { ...this.draft, categories: { ...this.draft.categories, [id]: on } };
  }

  private setQuiet(patch: Partial<PushPrefs['quiet']>) {
    if (!this.draft) return;
    this.draft = { ...this.draft, quiet: { ...this.draft.quiet, ...patch } };
  }

  private fmt(iso: string | null): string {
    if (!iso) return '—';
    try {
      return dayTimeText(new Date(iso));
    } catch {
      return iso;
    }
  }

  private renderDevice() {
    const api = isApi();
    const here = this.subscribedHere;
    const supported = this.support === 'ok';
    return html`<sw-card heading=${tr('המכשיר הזה')}>
      ${supported ? nothing : html`<div class="note" data-push-support=${this.support}>${SUPPORT_TEXT[this.support as Exclude<PushSupport, 'ok'>]}</div>`}
      ${isFramed() ? html`<div class="note">${tr('Arx פתוח כאן בתוך אפליקציית הבית. ההרשמה נרשמת על אותו משתמש גם בגישה מרחוק; לחיצה על התראה פותחת את Arx באותה אפליקציה.')}</div>` : nothing}
      <div class="row">
        <span class="lbl">${tr('התראות Push במכשיר הזה')}<span class="muted">${here ? tr('פעיל: התראות יגיעו גם כשהאפליקציה סגורה') : tr('כבוי')}</span></span>
        <span data-push-state=${here ? 'on' : 'off'}><sw-badge kind=${here ? 'live' : 'neutral'} label=${here ? tr('פעיל') : tr('כבוי')}></sw-badge></span>
      </div>
      <div class="foot">
        ${here
          ? html`<sw-button data-push-disable ?disabled=${this.busy || !api} @click=${() => this.disable()}>${tr('כיבוי במכשיר הזה')}</sw-button>`
          : html`<sw-button variant="primary" icon="bell" data-push-enable ?disabled=${this.busy || !api || !supported} @click=${() => this.enable()}>${tr('הפעלת התראות במכשיר הזה')}</sw-button>`}
        <sw-button icon="bell" data-push-test ?disabled=${this.busy || !api || !this.rows.length} @click=${() => this.test()}>${tr('שליחת התראת בדיקה')}</sw-button>
        ${this.message ? html`<span class="ok" data-push-message>${this.message}</span>` : nothing}
        ${this.error ? html`<span class="err" data-push-error>${this.error}</span>` : nothing}
      </div>
      ${this.back.note()}
    </sw-card>`;
  }

  private renderCategories() {
    const d = this.draft;
    return html`<sw-card heading=${tr('אילו התראות לשלוח')}>
      <div class="note">${tr('רק מה שמותר לך לראות: התראה על מצלמה מגיעה רק למי שיש לו גישה למצלמה או לקומה שלה.')}</div>
      ${CATEGORIES.map(
        (c) => html`<div class="row">
          <span class="lbl">${c.label}<span class="muted">${c.detail}</span></span>
          <sw-toggle data-push-cat=${c.id} label=${c.label} labelHidden ?checked=${d?.categories[c.id] ?? true} @change=${(e: CustomEvent<{ checked: boolean }>) => this.setCat(c.id, e.detail.checked)}></sw-toggle>
        </div>`,
      )}
    </sw-card>`;
  }

  private renderQuiet() {
    const q = this.draft?.quiet;
    return html`<sw-card heading=${tr('שעות שקט')}>
      <div class="row">
        <span class="lbl">${tr('שעות שקט')}<span class="muted">${tr('בטווח הזה לא יישלחו התראות (לפי אזור הזמן של המערכת)')}</span></span>
        <sw-toggle data-push-quiet label=${tr('שעות שקט')} labelHidden ?checked=${q?.enabled ?? false} @change=${(e: CustomEvent<{ checked: boolean }>) => this.setQuiet({ enabled: e.detail.checked })}></sw-toggle>
      </div>
      <div class="row">
        <span class="lbl">${tr('מ־ עד')}<span class="muted">${tr('טווח לילה (למשל 22:00–07:00) עובר את חצות')}</span></span>
        <span class="times">
          <sw-field><input type="time" lang=${dateInputLang()} data-push-from aria-label=${tr('תחילת שעות השקט')} .value=${q?.from ?? '22:00'} ?disabled=${!q?.enabled} @change=${(e: Event) => this.setQuiet({ from: (e.target as HTMLInputElement).value })} /></sw-field>
          <span>–</span>
          <sw-field><input type="time" lang=${dateInputLang()} data-push-to aria-label=${tr('סוף שעות השקט')} .value=${q?.to ?? '07:00'} ?disabled=${!q?.enabled} @change=${(e: Event) => this.setQuiet({ to: (e.target as HTMLInputElement).value })} /></sw-field>
        </span>
      </div>
      <div class="row">
        <span class="lbl">${tr('התראות קריטיות גם בשעות השקט')}<span class="muted">${tr('למשל מצלמה שאיבדה וידאו או דיסק שנכשל')}</span></span>
        <sw-toggle data-push-critical label=${tr('קריטיות גם בשקט')} labelHidden ?checked=${q?.allow_critical ?? true} ?disabled=${!q?.enabled} @change=${(e: CustomEvent<{ checked: boolean }>) => this.setQuiet({ allow_critical: e.detail.checked })}></sw-toggle>
      </div>
    </sw-card>`;
  }

  private renderDevices() {
    if (!this.rows.length) return nothing;
    return html`<sw-card heading=${tr('המכשירים שלי')} data-push-devices>
      ${this.rows.map(
        (r) => html`<div class="row" data-push-row=${r.id}>
          <span class="dev"><sw-icon name=${r.endpoint_hash === this.thisHash ? 'check' : 'bell'} size=${18}></sw-icon><span class="lbl">${serviceName(r.endpoint_host)}${r.endpoint_hash === this.thisHash ? ` · ${tr('המכשיר הזה')}` : ''}<span class="muted">${tr('נרשם {when}', { when: this.fmt(r.created_at) })} · ${tr('נשלח אחרון {when}', { when: this.fmt(r.last_ok_at) })}${r.failures ? ` · ${tr('{n} כשלים', { n: r.failures })}` : ''}${r.channel ? html` · <span class="ltr">${r.channel}</span>` : ''}</span></span></span>
          <sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.busy} @click=${() => this.removeRow(r)}>${tr('הסרה')}</sw-button>
        </div>`,
      )}
    </sw-card>`;
  }

  render() {
    const dirty = JSON.stringify(this.draft?.categories) !== JSON.stringify(this.prefs?.categories) || JSON.stringify(this.draft?.quiet) !== JSON.stringify(this.prefs?.quiet);
    const state = !this.loaded
      ? html`<sw-state-panel compact state="loading" data-push-loading></sw-state-panel>`
      : this.loadFailed
        ? html`<sw-state-panel compact state="error" heading=${tr('לא הצלחנו לקרוא את ההרשמות')} hint=${this.error} actionLabel=${tr('נסו שוב')} data-push-load-error @action=${() => void this.load()}></sw-state-panel>`
        : null;
    const body = html`<div class="sections" data-push-settings data-loaded=${this.loaded ? '1' : '0'}>
        ${state ?? this.renderDevice()}
        ${this.devicesOnly || state
          ? nothing
          : html`${this.renderCategories()} ${this.renderQuiet()}
            <div class="foot sticky"><sw-button variant="primary" icon="check" data-push-save ?disabled=${!dirty || this.busy || !isApi()} @click=${() => this.save()}>${tr('שמירת ההעדפות')}</sw-button></div>`}
        ${this.renderDevices()} <presence-opt-out></presence-opt-out> ${this.renderKey()}
      </div>`;
    if (this.embedded) return body;
    return html`<sw-page heading=${tr('התראות')} subheading=${isApi() ? (this.devicesOnly ? tr('המכשירים שלך') : tr('התראות Push לטלפון ולמחשב שלך · לכל משתמש בנפרד')) : tr('התראות Push · נתוני הדגמה')}>${body}</sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'arx-notifications-settings': ArxNotificationsSettings;
  }
}
