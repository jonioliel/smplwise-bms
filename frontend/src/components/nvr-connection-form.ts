import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { toggled } from './sw-toggle';
import './sw-button';
import './sw-dialog';
import './sw-field';
import './sw-state-panel';
import './frigate-summary';
import './nvr-writes-switch';
import './nvr-push-setup';
import { he } from '../i18n/he';
import { fieldLabel, optionLabel, vendorLabel } from '../i18n/nvr-fields';
import { capabilitiesOfTest } from '../api/frigate';
import { ApiError, describeError, fieldsOf } from '../api/client';
import {
  nvrConnection, nvrVendors, removeNvrConnection, saveNvrConnection, testNvrConnection,
  type ConnectionBody, type NvrConnection, type SaveResult, type TestResult, type Vendor,
} from '../api/nvr-connection';
import {
  addRecorder, recorderConnection, removeRecorder, saveRecorderConnection, testRecorderConnection, PRIMARY_RECORDER,
} from '../api/recorders';
import { can, isApi, insideOnly, LOCAL_ONLY_TEXT } from '../api/session';
import { announceRestartPending } from './nvr-restart-banner';
import { ReadBack } from './read-back';
import { tr } from '../i18n/msg/components';
import { loadPushHelp, pushHelpFailedPanel } from './recorder-push-help-lazy';
import { confirmWord, confirmWordMatches } from '../i18n/confirm-words';
import { hostBlockStyles, ltrStyles } from '../styles/fragments';
import {
  FIELD_PLACEHOLDER, PROMINENT_REASONS, TEST_TEXT, TLS_COMPAT_BUTTON, TLS_COMPAT_OFFER, VENDOR_AUTH_BOX, reasonText, testLineText, tlsDetail,
} from './nvr-connection-test-text';

/** ONVIF-UI-2500: what the camera search hands the add form (the wire `RecorderPrefill`). */
type RecorderPrefill = { host: string; http_port: number; vendor?: string; name?: string };

/** Fields the server keeps as columns; any other field of a vendor's catalogue entry travels in `extra`. */
const CORE = new Set(['host', 'http_port', 'rtsp_port', 'username', 'password']);

interface Draft {
  vendor: string;
  host: string;
  http_port: string;
  rtsp_port: string;
  username: string;
  password: string;
  extra: Record<string, string | boolean>;
}

const EMPTY: Draft = { vendor: '', host: '', http_port: '', rtsp_port: '', username: '', password: '', extra: {} };

/** CR-025: the warnings a connection test can return; each can be closed for this session (suppressing it for good is a
 * checkbox under "הגדרות מתקדמות"). */
const WARNING_TEXT: Record<string, string> = {
  basic_over_http: tr('הסיסמה נשלחת בלי הצפנה (Basic על HTTP). מומלץ לבחור HTTPS.'),
  tls_trust_any: tr('תעודת ה־HTTPS אינה נבדקת. מומלץ לנעוץ את תעודת המכשיר.'),
  vendor_auth_version: tr('המכשיר מבקש גרסת אימות של היצרן שאינה נתמכת. אם הכניסה נכשלת, החליפו בשרת ה־API של המכשיר את סוג ההצפנה.'),
  // PROVISION-V2-2590: the NVR lists no alarm-status read (the NMC units): its alarms arrive only by push
  events_push_only: tr('ה־NVR הזה שולח התראות רק בדחיפה. אחרי השמירה הגדירו בו את יעד הדחיפה שמוצג כאן, ובחרו „אירועים: דחיפה מהמכשיר”.'),
};
/** 422 answers that name one field (`details.fields`, read through `fieldsOf`): the line is short and the field is marked invalid. */
const FIELD_CODES = new Set(['host_refused', 'host_invalid', 'port_refused', 'port_invalid', 'username_invalid', 'username_required', 'password_required']);
/** Failures of an unreachable NVR: the only ones that may be saved after a typed confirmation (D6). */
const UNREACHABLE = new Set(['source_unavailable', 'timeout']);

/**
 * CR-022: the NVR connection form, one component for the setup wizard and the settings card. The vendor comes from the
 * server's catalogue (a vendor still `planned` is listed as "בקרוב" and cannot be chosen); the fields follow the chosen
 * vendor. The password is write-only: the form never holds the stored one ("הוגדרה סיסמה" + "שנה") and clears what was typed
 * after a save. Save runs the read-only test on the server first; an unreachable NVR can be saved only after typing the word
 * "שמור". A vendor change with cameras needs "הסר NVR" first (the cameras stay, disabled). Holders of system.configure only.
 * Fires `nvr-connection-saved` (detail: the save result) and `nvr-connection-removed`; a restart is then required, which the
 * shell's banner shows (announceRestartPending).
 * CR-024 (multi-NVR): `recorderId` names the recorder (default the first, whose routes are the CR-022 ones); `context="add"` is
 * the "הוסף NVR" sheet: a name field, no "ללא NVR" choice, and the save adds a recorder (`nvr-recorder-added`).
 */
@customElement('nvr-connection-form')
export class NvrConnectionForm extends LitElement {
  /** `wizard`: the form is always open (the step is about choosing); `settings`: a summary first, the form on "עריכה". */
  @property() context: 'settings' | 'wizard' | 'add' = 'settings';
  /** CR-024: the recorder this form edits (ignored in `add`). */
  @property({ attribute: 'recorder-id' }) recorderId = PRIMARY_RECORDER;
  /** ONVIF-UI-2500 (Q59): `add` only - a device the camera search found that looks like a recorder opens this form with its address,
   * HTTP port, the vendor when known and its name. Never a credential: the user name and the password are typed here as always. */
  @property({ attribute: false }) prefill: RecorderPrefill | null = null;
  @state() private addName = '';
  @state() private loadState: 'loading' | 'ready' | 'error' = 'loading';
  @state() private loadError = '';
  @state() private view: NvrConnection | null = null;
  @state() private vendors: Vendor[] = [];
  @state() private draft: Draft = { ...EMPTY };
  @state() private editing = false;
  @state() private changePassword = false;
  @state() private busy: '' | 'test' | 'save' | 'remove' = '';
  @state() private msg: { tone: 'ok' | 'err'; text: string } | null = null;
  @state() private testLine: { ok: boolean; text: string } | null = null;
  /** The last failure was an unreachable NVR: "שמור בכל זאת" is offered. */
  @state() private offerUntested = false;
  @state() private untestedOpen = false;
  @state() private removeOpen = false;
  @state() private word = '';
  /** The server answered `remove_first` (a vendor change with cameras present). */
  @state() private lockedByServer = false;
  /** Someone else changed the connection meanwhile (409 stale): the form offers "טען מחדש" and sends nothing until then. */
  @state() private stale = false;
  /** The server no longer knows this (further) recorder: the read that proves its removal. */
  @state() private gone = false;
  /** The field a 422 answer named (`fieldsOf`): marked `aria-invalid` until the draft changes. */
  @state() private invalidField = '';
  /** CR-025: the last test's transport facts, warnings and certificate (cleared when the draft changes). */
  @state() private lastTest: TestResult | null = null;
  @state() private dismissed: string[] = [];
  @state() private advancedOpen = false;
  /** RECORDER-PUSH-HELP-2600: the "איך מגדירים?" dialog of a Provision-ISR recorder's events mode (its code loads on the first press). */
  @state() private pushHelp = false;
  /** REVIEW-2600C M2: the press could not load the dialog's code - the field says so, with a reload. */
  @state() private pushHelpFailed = false;

  /** Phone: 44 px targets (the large button size) - the product's touch rule; elsewhere the compact size. */
  private readonly mq = window.matchMedia('(max-width: 767px)');
  private readonly onMq = () => this.requestUpdate();
  private get btn(): 'sm' | 'lg' {
    return this.mq.matches ? 'lg' : 'sm';
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.mq.removeEventListener('change', this.onMq);
  }

  connectedCallback() {
    super.connectedCallback();
    this.mq.addEventListener('change', this.onMq);
    if (isApi() && can('system.configure') && !insideOnly('recorder_connection')) void this.load();
  }

  /** '' when the connection was read, else why not. SMALL-FINDINGS-2790: a form that is on the screen stays there when a later read fails. */
  private async load(): Promise<string> {
    if (!this.view) this.loadState = 'loading';
    try {
      const [vendors, view] = await Promise.all([nvrVendors(), this.loadView()]);
      this.vendors = vendors;
      this.view = view;
      this.gone = false;
      this.loadError = '';
      this.lockedByServer = false;
      this.stale = false;
      this.invalidField = '';
      this.loadState = 'ready';
      this.editing = this.context !== 'settings' || !view.vendor || view.state === 'not_chosen' || view.state === 'unreadable' || view.state === 'refused';
      this.seed();
      this.back.landed();
      return '';
    } catch (err) {
      this.loadError = describeError(err);
      this.gone = !!this.view && !this.primary && err instanceof ApiError && err.status === 404;
      if (this.gone) {
        this.back.landed();
        return '';
      }
      this.loadState = this.view ? 'ready' : 'error';
      return this.loadError;
    }
  }

  /** SMALL-FINDINGS-2790: "the NVR was removed" and "saved as a new NVR" are said - and handed on - when the connection reads so. */
  private readonly back = new ReadBack(this, () => this.load());

  /** "טען מחדש" after someone else's change: when the read fails, what is on the screen stays and the reason is said. */
  private async reload() {
    if ((await this.load()) || this.gone) this.msg = { tone: 'err', text: this.loadError };
  }

  private get primary(): boolean {
    return this.context !== 'add' && this.recorderId === PRIMARY_RECORDER;
  }

  /** CR-024: the stored view of this recorder; in `add` an empty one (nothing stored yet). */
  private loadView(): Promise<NvrConnection> {
    if (this.context === 'add') {
      return Promise.resolve({
        vendor: null, host: null, http_port: null, rtsp_port: null, username: null, user: null, extra: {}, has_password: false, state: 'not_chosen', source: null,
        revision: 0, updated_at: null, updated_by: null, pending_restart: false, legacy_options_differ: false, in_addon: false, restart: 'manual', cameras: 0, vendor_locked: false,
      });
    }
    return this.primary ? nvrConnection() : recorderConnection(this.recorderId);
  }

  /** The draft starts from the stored connection (never a password) - or empty when nothing was chosen. */
  private seed() {
    const v = this.view;
    const known = v?.vendor && this.vendors.some((x) => x.id === v.vendor);
    this.draft = known && v
      ? {
          vendor: String(v.vendor), host: v.host ?? '', http_port: v.http_port ? String(v.http_port) : '', rtsp_port: v.rtsp_port ? String(v.rtsp_port) : '',
          username: v.username ?? '', password: '', extra: { ...(v.extra ?? {}) } as Record<string, string | boolean>,
        }
      : { ...EMPTY, extra: {} };
    this.changePassword = false;
    this.testLine = null;
    this.offerUntested = false;
    const p = this.context === 'add' ? this.prefill : null;
    if (p) {
      this.draft = { ...this.draft, host: p.host, http_port: p.http_port ? String(p.http_port) : '' };
      if (p.vendor) this.chooseVendor(p.vendor); // only an available vendor is taken (chooseVendor checks); otherwise the type is chosen here
      this.addName = p.name ?? '';
    }
  }

  private get spec(): Vendor | undefined {
    return this.vendors.find((v) => v.id === this.draft.vendor);
  }

  private label(id: string | null | undefined): string {
    if (!id) return '—';
    const v = this.vendors.find((x) => x.id === id);
    return v ? vendorLabel(v.id, v.label) : id;
  }

  private setDraft(patch: Partial<Draft>) {
    this.draft = { ...this.draft, ...patch };
    this.testLine = null;
    this.offerUntested = false;
    this.msg = null;
    this.invalidField = '';
    this.lastTest = null;
  }

  /** A 422 that names a field (security review contract): mark it; `password_required` - also with `details.reason =
   * destination_changed` - drops the "kept" state so the password has to be typed. Returns the short line, or null.
   * ADR-019 (ADR019-FAMILY3-2510): the field is read through the one field reader (canonical `details.fields`, legacy `field`). */
  private fieldError(err: unknown): string | null {
    if (!(err instanceof ApiError) || !FIELD_CODES.has(err.code)) return null;
    const field = fieldsOf(err)[0] ?? '';
    if (err.code === 'password_required') {
      this.changePassword = true;
      this.draft = { ...this.draft, password: '' };
    }
    this.invalidField = field;
    return TEST_TEXT[err.code] ?? describeError(err);
  }

  /** 409 `stale` or 422 `revision_required`: the loaded connection is not the current one - send nothing until "טען מחדש". */
  private isStale(err: unknown): boolean {
    return err instanceof ApiError && (err.code === 'stale' || err.code === 'revision_required');
  }

  private chooseVendor(id: string) {
    const spec = this.vendors.find((v) => v.id === id);
    if (!spec || spec.status !== 'available') return;
    const d = this.draft;
    // CR-025: select fields start at their first (default) choice, so what the form shows is what is saved
    const extra: Record<string, string | boolean> = { ...d.extra };
    for (const f of spec.fields) if (f.kind === 'select' && extra[f.key] === undefined && f.options?.length) extra[f.key] = f.options[0][0];
    this.setDraft({
      vendor: id,
      http_port: d.http_port || (spec.default_ports.http_port ? String(spec.default_ports.http_port) : ''),
      rtsp_port: d.rtsp_port || (spec.default_ports.rtsp_port ? String(spec.default_ports.rtsp_port) : ''),
      extra,
    });
  }

  /** Whether the stored password still applies: same vendor as stored, and the installer did not choose to change it. */
  private get keepsStoredPassword(): boolean {
    const v = this.view;
    if (!v?.has_password || v.vendor !== this.draft.vendor || this.changePassword) return false;
    // a changed destination (address or port) never inherits the stored password: it has to be typed again (server rule)
    const d = this.draft;
    return d.host.trim() === (v.host ?? "") && d.http_port.trim() === String(v.http_port ?? "") && d.rtsp_port.trim() === String(v.rtsp_port ?? "");
  }

  private body(): ConnectionBody {
    const d = this.draft;
    if (d.vendor === 'none') return { vendor: 'none' };
    const extra: Record<string, string | number | boolean> = {};
    for (const f of this.spec?.fields ?? []) {
      if (CORE.has(f.key)) continue;
      const val = d.extra[f.key];
      if (val !== undefined && val !== '') extra[f.key] = val;
    }
    const num = (s: string) => (s.trim() === '' ? null : Number(s));
    return {
      vendor: d.vendor, host: d.host.trim(), http_port: num(d.http_port), rtsp_port: num(d.rtsp_port), username: d.username.trim(),
      ...(d.password ? { password: d.password } : {}), ...(Object.keys(extra).length ? { extra } : {}),
    };
  }

  /** Required fields present: every `required` field of the vendor (the password counts when one is already stored). */
  private get complete(): boolean {
    const d = this.draft;
    if (!d.vendor) return false;
    if (this.context === 'add' && (!this.addName.trim() || d.vendor === 'none')) return false;
    if (d.vendor === 'none') return true;
    for (const f of this.spec?.fields ?? []) {
      if (!f.required) continue;
      if (f.key === 'password') {
        if (!d.password && !this.keepsStoredPassword) return false;
      } else if (f.key === 'host' && !d.host.trim()) return false;
      else if (f.key === 'username' && !d.username.trim()) return false;
      else if (!CORE.has(f.key) && (d.extra[f.key] === undefined || d.extra[f.key] === '')) return false;
    }
    return true;
  }

  /** PROVISION-TEST-CLARITY-2590: the reason's sentence (cause + next step) when the server names one, else the code's line. */
  private testText(r: TestResult): string {
    return testLineText(r);
  }

  private async runTest() {
    if (this.busy || !this.complete || this.draft.vendor === 'none') return;
    this.busy = 'test';
    this.msg = null;
    this.offerUntested = false;
    try {
      const body = { ...this.body(), use_stored_password: this.keepsStoredPassword };
      // a new recorder has nothing stored: its candidate is tested through the first recorder's test route (typed password only)
      const r = this.primary || this.context === 'add' ? await testNvrConnection(this.context === 'add' ? { ...body, use_stored_password: false } : body)
        : await testRecorderConnection(this.recorderId, body);
      this.testLine = { ok: r.ok, text: this.testText(r) };
      this.offerUntested = !r.ok && UNREACHABLE.has(r.code);
      this.lastTest = r;
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      this.testLine = { ok: false, text: this.fieldError(err) ?? TEST_TEXT[code] ?? describeError(err) };
    } finally {
      this.busy = '';
    }
  }

  private async save(untested = false) {
    if (this.busy || !this.complete) return;
    if (untested && !confirmWordMatches('nvr_save_untested', this.word)) return;
    this.busy = 'save';
    this.msg = null;
    this.testLine = null;
    try {
      const extra = untested ? { save_untested: true, confirm_text: this.word.trim() } : {}; // what was typed (Hebrew or English word)
      if (this.context === 'add') {
        const added = await addRecorder({ ...this.body(), name: this.addName.trim(), ...extra });
        this.untestedOpen = false;
        this.word = '';
        this.draft = { ...EMPTY, extra: {} };
        this.addName = '';
        this.msg = { tone: 'ok', text: added.untested ? tr('נוסף בלי בדיקת חיבור') : [tr('נוסף'), added.device?.model].filter(Boolean).join(' · ') };
        announceRestartPending(true);
        this.dispatchEvent(new CustomEvent('nvr-recorder-added', { bubbles: true, composed: true, detail: added }));
        return;
      }
      const body = { ...this.body(), if_revision: this.view?.revision ?? 0, ...extra };
      const r: SaveResult = this.primary ? await saveNvrConnection(body) : await saveRecorderConnection(this.recorderId, body);
      if (r.new_recorder) {
        // CR-024: a different device than the removed first recorder - saved under a new id; this form keeps showing the first recorder
        this.untestedOpen = false;
        this.word = '';
        this.seed(); // what was typed is gone at once: it was saved, and a second press must not send it again
        announceRestartPending(true);
        await this.back.confirm(() => {
          this.msg = { tone: 'ok', text: tr('נשמר כ־NVR חדש') };
          this.dispatchEvent(new CustomEvent('nvr-connection-saved', { bubbles: true, composed: true, detail: r }));
        });
        return;
      }
      this.view = r;
      this.editing = this.context === 'wizard';
      this.untestedOpen = false;
      this.word = '';
      this.seed(); // the typed password is gone: the form never keeps it
      this.msg = {
        tone: 'ok',
        text: r.vendor === 'none' ? tr('נשמר: ללא NVR') : r.untested ? tr('נשמר בלי בדיקת חיבור') : [tr('החיבור נבדק ונשמר'), r.device?.model, r.device?.channels != null ? tr('{n} ערוצים', { n: r.device.channels }) : null].filter(Boolean).join(' · '),
      };
      announceRestartPending(true);
      this.dispatchEvent(new CustomEvent('nvr-connection-saved', { bubbles: true, composed: true, detail: r }));
    } catch (err) {
      this.untestedOpen = false;
      this.word = '';
      const fieldLine = this.fieldError(err);
      if (this.isStale(err)) {
        this.msg = { tone: 'err', text: describeError(err) };
        this.stale = true;
      } else if (fieldLine) {
        this.msg = { tone: 'err', text: fieldLine };
      } else {
        if (err instanceof ApiError && err.code === 'remove_first') this.lockedByServer = true;
        // PROVISION-TEST-CLARITY-2590: a save refused by its test names the cause (`details.reason`) - the form's own sentence
        const why: unknown = err instanceof ApiError ? err.body.details?.reason : undefined;
        const reason = typeof why === 'string' ? reasonText(why) : null;
        this.msg = { tone: 'err', text: reason ?? describeError(err) };
        this.offerUntested = err instanceof ApiError && err.body.details?.can_save_untested === true;
      }
    } finally {
      this.busy = '';
    }
  }

  private async removeNvr() {
    if (this.busy || !confirmWordMatches('nvr_remove', this.word)) return;
    this.busy = 'remove';
    this.msg = null;
    try {
      if (this.primary) await removeNvrConnection(this.word.trim(), this.view?.revision ?? 0);
      else await removeRecorder(this.recorderId, this.word.trim(), this.view?.revision ?? 0);
      this.removeOpen = false;
      this.word = '';
      announceRestartPending(true);
      await this.back.confirm(() => {
        this.msg = { tone: 'ok', text: tr('ה־NVR הוסר') };
        this.dispatchEvent(new CustomEvent('nvr-connection-removed', { bubbles: true, composed: true }));
      }, () => this.gone || !this.view?.vendor || this.view.vendor === 'none');
    } catch (err) {
      this.removeOpen = false;
      this.msg = { tone: 'err', text: describeError(err) };
      if (this.isStale(err)) this.stale = true;
    } finally {
      this.busy = '';
    }
  }

  private msgLine(m: { tone: 'ok' | 'err'; text: string }) {
    return html`<div class=${`line ${m.tone}`} role=${m.tone === 'err' ? 'alert' : 'status'} data-conn-msg>${m.text}</div>`;
  }

  private cancelEdit() {
    this.editing = false;
    this.seed();
    this.msg = null;
  }

  // ------------------------------------------------------------------ rendering

  private summary(v: NvrConnection) {
    const none = v.vendor === 'none';
    const rows: [string, unknown, string?][] = [[tr('סוג'), none ? tr('ללא NVR') : this.label(v.vendor)]];
    if (!none) {
      rows.push([tr('כתובת · פורט HTTP · RTSP'), html`<span class="ltr">${v.host ?? '—'} · ${v.http_port ?? '—'} · ${v.rtsp_port ?? '—'}</span>`]);
      rows.push([tr('משתמש'), v.state === 'unreadable' ? tr('יש להזין סיסמה מחדש') : html`<span class="ltr">${v.username ?? '—'}</span> · ${v.has_password ? tr('הוגדרה סיסמה') : tr('חסרה סיסמה')}`, v.has_password ? 'ok' : 'warn']);
    }
    return html`<div data-conn-summary>${rows.map(([k, val, tone]) => html`<div class="row"><span>${k}</span><span class=${`val ${tone ?? ''}`}>${val}</span></div>`)}</div>`;
  }

  private field(f: Vendor['fields'][number]) {
    const d = this.draft;
    const key = f.key;
    if (key === 'password') return this.passwordField(f);
    // PROVISION-CATALOG-I18N-2600: the server's (Hebrew) label in the interface language, by the field's key
    const label = fieldLabel(d.vendor, f);
    if (f.kind === 'select') {
      const cur = String(d.extra[key] ?? f.options?.[0]?.[0] ?? '');
      return html`<sw-field label=${label}><select data-conn-field=${key} @change=${(e: Event) => this.setDraft({ extra: { ...d.extra, [key]: (e.target as HTMLSelectElement).value } })}>
        ${(f.options ?? []).map(([val, lab]) => html`<option value=${val} ?selected=${val === cur}>${optionLabel(key, val, lab)}</option>`)}
      </select>${key === 'event_mode' && d.vendor === 'provision_isr' && this.context !== 'add' ? html`<button type="button" slot="message" class="linkbtn helplink" data-conn-push-help aria-haspopup="dialog" @click=${() => this.openPushHelp()}>${tr('איך מגדירים?')}</button>${this.pushHelpFailed ? html`<div slot="message">${pushHelpFailedPanel()}</div>` : nothing}` : nothing}</sw-field>`;
    }
    if (f.kind === 'bool') {
      return html`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${label} data-conn-field=${key} .checked=${d.extra[key] === true} @change=${(e: Event) => this.setDraft({ extra: { ...d.extra, [key]: toggled(e) } })}></sw-toggle>${label}</label>`;
    }
    const isPort = f.kind === 'port';
    const value = key === 'host' ? d.host : key === 'http_port' ? d.http_port : key === 'rtsp_port' ? d.rtsp_port : key === 'username' ? d.username : String(d.extra[key] ?? '');
    const set = (s: string) => this.setDraft(key === 'host' ? { host: s } : key === 'http_port' ? { http_port: s } : key === 'rtsp_port' ? { rtsp_port: s } : key === 'username' ? { username: s } : { extra: { ...d.extra, [key]: s } });
    // PROVISION-TEST-CLARITY-2590: an empty HTTPS port means 443 - the placeholder says so
    return html`<sw-field label=${label}><input data-ltr data-conn-field=${key} aria-invalid=${this.invalidField === key ? 'true' : 'false'} type=${isPort ? 'number' : 'text'} inputmode=${isPort ? 'numeric' : 'text'} placeholder=${FIELD_PLACEHOLDER[key] ?? ''} autocomplete="off" autocapitalize="off" spellcheck="false" .value=${value} @input=${(e: Event) => set((e.target as HTMLInputElement).value)} /></sw-field>`;
  }

  /** RECORDER-PUSH-HELP-2600: the push setup steps (components/recorder-push-help.ts, loaded on the first press). */
  private openPushHelp() {
    // REVIEW-2600C M2: the load settles - the dialog opens, or the field shows the failed line with "רענן את הדף" (no unhandled rejection)
    void loadPushHelp().then((ok) => {
      this.pushHelpFailed = !ok;
      this.pushHelp = ok;
    });
  }

  /** Write-only: a stored password is "הוגדרה סיסמה" with "שנה"; the input only ever holds what is being typed now. */
  private passwordField(f: Vendor['fields'][number]) {
    const label = fieldLabel(this.draft.vendor, f);
    if (this.keepsStoredPassword) {
      return html`<div class="pwset" data-conn-password-set><span>${label}:${tr('הוגדרה סיסמה')}</span><button type="button" class="linkbtn" data-conn-password-change @click=${() => (this.changePassword = true)}>${tr('שנה')}</button></div>`;
    }
    return html`<sw-field label=${label}><input type="password" data-ltr data-conn-field="password" data-conn-password aria-invalid=${this.invalidField === 'password' ? 'true' : 'false'} autocomplete="new-password" .value=${this.draft.password} @input=${(e: Event) => this.setDraft({ password: (e.target as HTMLInputElement).value })} /></sw-field>`;
  }

  /** CR-025: fields that do not apply to the current choices are hidden (HTTPS port / certificate only over HTTPS). */
  private visibleFields(spec: Vendor) {
    const https = this.draft.extra.scheme === 'https';
    return spec.fields.filter((f) => https || !['https_port', 'tls_mode', 'tls_pin', 'tls_legacy', 'suppress_tls_warning'].includes(f.key));
  }

  /** PROVISION-TEST-CLARITY-2590: turn on the TLS compatibility level for an old device - always together with pinning the certificate
   * the compatibility handshake read (the server ignores `tls_legacy` outside pin mode). The next test sends credentials over the pin. */
  private enableTlsCompat(sha256: string) {
    this.setDraft({ extra: { ...this.draft.extra, tls_mode: 'pin', tls_pin: sha256, tls_legacy: true } });
    this.advancedOpen = true;
  }

  /** PROVISION-TEST-CLARITY-2590: the outcome that needs work on the device itself, as a box with steps that cannot be closed. */
  private outcomeBox() {
    const r = this.lastTest;
    if (!r || r.ok || !r.reason || !PROMINENT_REASONS.has(r.reason)) return nothing;
    return html`<div class="note alertbox" role="alert" data-conn-outcome=${r.reason}>
      <b>${VENDOR_AUTH_BOX.heading}</b>
      <ol>${VENDOR_AUTH_BOX.steps.map((s) => html`<li>${s}</li>`)}</ol>
    </div>`;
  }

  /** CR-025: what the last test learned - dismissible warnings and the certificate to pin. */
  private testExtras() {
    const r = this.lastTest;
    if (!r) return nothing;
    // the vendor-auth box replaces its own info warning (one message, the prominent one)
    const boxed = !r.ok && r.reason === 'vendor_auth_unsupported';
    const warnings = (r.warnings ?? []).filter((w) => WARNING_TEXT[w] && !this.dismissed.includes(w) && !(boxed && w === 'vendor_auth_version'));
    const cert = r.certificate;
    const pinned = this.draft.extra.tls_pin && cert && this.draft.extra.tls_pin === cert.sha256;
    const detail = r.ok ? '' : tlsDetail(r);
    const compat: string | null = !r.ok && r.tls_compat_available === true && cert ? cert.sha256 : null; // the certificate to pin with it
    return html`${this.draft.vendor === 'frigate' && r.ok ? html`<frigate-summary .caps=${r.capabilities ?? capabilitiesOfTest(r)}></frigate-summary>` : nothing}${this.outcomeBox()}${detail ? html`<div class="note" data-conn-tls-error><span class="ltr mono">${detail}</span></div>` : nothing}${compat ? html`<div class="note warn warnrow" data-conn-tls-compat><span>${TLS_COMPAT_OFFER}</span>
        <button type="button" class="linkbtn" data-conn-tls-compat-enable @click=${() => this.enableTlsCompat(compat)}>${TLS_COMPAT_BUTTON}</button></div>` : nothing}${warnings.map((w) => html`<div class="note warn warnrow" role="note" data-conn-warning=${w}><span>${WARNING_TEXT[w]}</span>
        <button type="button" class="linkbtn" aria-label=${tr('סגור')} data-conn-warning-dismiss=${w} @click=${() => (this.dismissed = [...this.dismissed, w])}>×</button></div>`)}
      ${cert && !compat ? html`<div class="note cert" data-conn-certificate>
          <span>${tr('תעודת המכשיר')}${cert.self_signed ? ` ${tr('(חתומה עצמית)')}` : ''}: <span class="ltr mono">${cert.sha256.slice(0, 16)}…</span>${cert.matches_pin === false ? html` · <b>${tr('שונה מהתעודה שננעצה')}</b>` : nothing}</span>
          ${pinned ? html`<span class="ok">${tr('ננעצה')}</span>` : html`<button type="button" class="linkbtn" data-conn-pin @click=${() => this.setDraft({ extra: { ...this.draft.extra, tls_mode: 'pin', tls_pin: cert.sha256 } })}>${tr('נעץ תעודה זו')}</button>`}
        </div>` : nothing}`;
  }

  private form(v: NvrConnection) {
    const d = this.draft;
    const spec = this.spec;
    const locked = v.vendor_locked || this.lockedByServer;
    return html`<div class="form" data-nvr-connection-form>
      ${this.context === 'add'
        ? html`<sw-field label=${tr('שם')}><input data-conn-name maxlength="60" autocomplete="off" .value=${this.addName} @input=${(e: Event) => { this.addName = (e.target as HTMLInputElement).value; this.msg = null; }} /></sw-field>`
        : nothing}
      <sw-field label=${tr('סוג NVR')}>
        <select data-conn-vendor ?disabled=${v.vendor_locked || this.busy !== ''} @change=${(e: Event) => this.chooseVendor((e.target as HTMLSelectElement).value)}>
          <option value="" disabled ?selected=${!d.vendor}>${tr('בחרו סוג NVR')}</option>
          ${this.vendors.filter((x) => this.primary || x.id !== 'none').map((x) => html`<option value=${x.id} ?disabled=${x.status !== 'available'} ?selected=${x.id === d.vendor}>${vendorLabel(x.id, x.label)}${x.status !== 'available' ? ` · ${tr('בקרוב')}` : ''}</option>`)}
        </select>
      </sw-field>
      ${locked ? html`<div class="note" data-conn-vendor-locked>${tr('יש להסיר את ה־NVR לפני החלפת סוג')}</div>` : nothing}
      ${v.state === 'unreadable' ? html`<div class="note warn" data-conn-unreadable>${tr('יש להזין סיסמה מחדש')}</div>` : nothing}
      ${v.state === 'refused' ? html`<div class="note warn" data-conn-refused>${tr('הכתובת השמורה אינה מותרת - יש להזין כתובת מחדש')}</div>` : nothing}
      ${spec && spec.fields.length ? html`<div class="grid">${this.visibleFields(spec).filter((f) => !f.advanced).map((f) => this.field(f))}</div>` : nothing}
      ${spec && spec.fields.some((f) => f.advanced) ? html`<details class="adv" data-conn-advanced ?open=${this.advancedOpen} @toggle=${(e: Event) => (this.advancedOpen = (e.target as HTMLDetailsElement).open)}>
          <summary>${tr('הגדרות מתקדמות')}</summary><div class="grid">${this.visibleFields(spec).filter((f) => f.advanced).map((f) => this.field(f))}</div></details>` : nothing}
      ${this.testLine ? html`<div class=${`line ${this.testLine.ok ? 'ok' : 'err'}`} role="status" data-conn-test-result data-ok=${String(this.testLine.ok)}>${this.testLine.text}</div>` : nothing}
      ${this.testExtras()}
      ${d.vendor === 'frigate' ? html`<div class="note" data-conn-frigate-hint>${he.frigate.summary.viewerHint} ${he.frigate.summary.linkHint}</div>` : nothing}
      <div class="actions">
        ${d.vendor && d.vendor !== 'none' ? html`<sw-button size=${this.btn} icon="activity" ?disabled=${!this.complete || this.busy !== ''} data-conn-test @click=${() => this.runTest()}>${this.busy === 'test' ? tr('בודק…') : tr('בדוק חיבור')}</sw-button>` : nothing}
        <sw-button size=${this.btn} variant="primary" icon="check" ?disabled=${!this.complete || this.busy !== '' || this.stale} data-conn-save @click=${() => this.save()}>${this.busy === 'save' ? tr('שומר…') : this.context === 'add' ? tr('הוסף') : tr('שמור')}</sw-button>
        ${this.offerUntested ? html`<sw-button size=${this.btn} variant="ghost" data-conn-save-anyway ?disabled=${this.busy !== ''} @click=${() => { this.word = ''; this.untestedOpen = true; }}>${tr('שמור בכל זאת')}</sw-button>` : nothing}
        ${this.context === 'settings' && !(this.view?.state === 'not_chosen' || !this.view?.vendor) ? html`<sw-button size=${this.btn} variant="ghost" ?disabled=${this.busy !== ''} data-conn-cancel @click=${() => this.cancelEdit()}>${tr('ביטול')}</sw-button>` : nothing}
      </div>
    </div>`;
  }

  render() {
    if (!isApi() || !can('system.configure')) return nothing;
    if (insideOnly('recorder_connection')) return html`<p class="note" data-nvr-local-only role="status">${LOCAL_ONLY_TEXT}</p>`;
    if (this.loadState === 'loading') return html`<sw-state-panel state="loading" compact heading=${tr('קורא את פרטי החיבור…')}></sw-state-panel>`;
    if (this.loadState === 'error' || !this.view) return html`<sw-state-panel state="error" compact heading=${tr('פרטי החיבור לא נטענו')} hint=${this.loadError} actionLabel=${tr('נסה שוב')} @action=${() => this.load()}></sw-state-panel>`;
    if (this.gone) return this.msg ? this.msgLine(this.msg) : html`<sw-state-panel state="error" compact heading=${tr('פרטי החיבור לא נטענו')} hint=${this.loadError}></sw-state-panel>`;
    const v = this.view;
    const hasConnection = !!v.vendor && v.state !== 'not_chosen';
    return html`<div class="wrap" data-conn-form-root data-conn-state=${v.state}>
      ${!this.editing && hasConnection ? this.summary(v) : nothing}
      ${!this.editing && hasConnection && this.context === 'settings' && (v.vendor === 'hikvision' || v.vendor === 'provision_isr') ? html`<nvr-writes-switch recorder-id=${this.recorderId}></nvr-writes-switch>` : nothing}
      ${!this.editing && hasConnection && this.context === 'settings' && v.vendor === 'provision_isr' ? html`<nvr-push-setup recorder-id=${this.recorderId}></nvr-push-setup>` : nothing}
      ${v.legacy_options_differ && !this.editing ? html`<div class="note" data-conn-legacy>${tr('פרטי חיבור ישנים בתשתית המערכת אינם בשימוש')}</div>` : nothing}
      ${this.editing ? this.form(v) : html`<div class="actions">
          <sw-button size=${this.btn} icon="edit" data-conn-edit @click=${() => { this.seed(); this.editing = true; this.msg = null; }}>${tr('עריכה')}</sw-button>
          ${v.vendor && v.vendor !== 'none' ? html`<sw-button size=${this.btn} variant="danger" icon="trash" data-conn-remove @click=${() => { this.word = ''; this.removeOpen = true; }}>${tr('הסר NVR')}</sw-button>` : nothing}
        </div>`}
      ${this.editing && hasConnection && v.vendor !== 'none' && this.context === 'settings' ? html`<div class="actions"><sw-button size=${this.btn} variant="danger" icon="trash" data-conn-remove ?disabled=${this.busy !== ''} @click=${() => { this.word = ''; this.removeOpen = true; }}>${tr('הסר NVR')}</sw-button></div>` : nothing}
      ${this.msg ? this.msgLine(this.msg) : nothing}${this.back.note()}
      ${this.stale ? html`<div class="actions"><sw-button size=${this.btn} icon="refresh" data-conn-reload @click=${() => void this.reload()}>${tr('טען מחדש')}</sw-button></div>` : nothing}
      ${this.pushHelp ? html`<recorder-push-help open recorder-id=${this.recorderId} @close=${() => (this.pushHelp = false)}></recorder-push-help>` : nothing}
      ${this.untestedOpen
        ? html`<sw-dialog open heading=${tr('שמירה בלי בדיקת חיבור')} subheading=${tr('לא ניתן להתחבר ל־NVR כרגע')} data-conn-untested-dialog @close=${() => (this.untestedOpen = false)}>
            <sw-field label=${tr('לאישור הקלידו „{word}”', { word: confirmWord('nvr_save_untested') })}><input data-ltr data-conn-untested-word autocomplete="off" .value=${this.word} @input=${(e: Event) => (this.word = (e.target as HTMLInputElement).value)} /></sw-field>
            <div slot="footer"><sw-button variant="primary" ?disabled=${this.busy !== '' || !confirmWordMatches('nvr_save_untested', this.word)} data-conn-untested-confirm @click=${() => this.save(true)}>${this.busy === 'save' ? tr('שומר…') : tr('שמור')}</sw-button><sw-button variant="ghost" @click=${() => (this.untestedOpen = false)}>${tr('ביטול')}</sw-button></div>
          </sw-dialog>`
        : nothing}
      ${this.removeOpen
        ? html`<sw-dialog open heading=${tr('הסרת NVR')} subheading=${tr('המצלמות יישארו במערכת ויושבתו')} data-conn-remove-dialog @close=${() => (this.removeOpen = false)}>
            <sw-field label=${tr('להסרה הקלידו „{word}”', { word: confirmWord('nvr_remove') })}><input data-ltr data-conn-remove-word autocomplete="off" .value=${this.word} @input=${(e: Event) => (this.word = (e.target as HTMLInputElement).value)} /></sw-field>
            <div slot="footer"><sw-button variant="danger" ?disabled=${this.busy !== '' || !confirmWordMatches('nvr_remove', this.word)} data-conn-remove-confirm @click=${() => this.removeNvr()}>${this.busy === 'remove' ? tr('מסיר…') : tr('הסר NVR')}</sw-button><sw-button variant="ghost" @click=${() => (this.removeOpen = false)}>${tr('ביטול')}</sw-button></div>
          </sw-dialog>`
        : nothing}
    </div>`;
  }

  static styles = css`
    ${hostBlockStyles}
    .wrap,
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-inline-size: 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .row:last-child {
      border-block-end: 0;
    }
    .val {
      color: var(--sw-text-2);
      text-align: end;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .val.ok {
      color: var(--sw-success-text);
    }
    .val.warn {
      color: var(--sw-warning-text);
    }
    ${ltrStyles}
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .note,
    .line {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .note.warn {
      color: var(--sw-warning-text, var(--sw-warning));
    }
    .line.ok {
      color: var(--sw-success-text);
    }
    .line.err {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .pwset {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      min-block-size: 44px;
    }
    .linkbtn.helplink {
      display: flex;
      align-items: center;
      inline-size: fit-content;
      margin-inline-end: auto;
      padding-inline: 0;
      min-inline-size: 0;
    }
    .linkbtn {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      color: var(--sw-accent-text, var(--sw-accent));
      font-weight: var(--sw-fw-semibold);
      padding-inline: 12px;
      min-inline-size: 44px;
      min-block-size: 44px;
      display: inline-grid;
      place-items: center;
    }
    .linkbtn:focus-visible {
      outline: 2px solid var(--sw-accent);
      border-radius: var(--sw-r-xs);
    }
    .adv summary {
      cursor: pointer;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      min-block-size: 32px;
      display: flex;
      align-items: center;
    }
    .adv .grid {
      margin-block-start: 8px;
    }
    .warnrow,
    .cert {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .cert .ok {
      color: var(--sw-success-text);
    }
    .mono {
      font-family: var(--sw-font-mono, monospace);
    }
    /* PROVISION-TEST-CLARITY-2590: an outcome that needs work on the device - prominent, not dismissible */
    .alertbox {
      color: var(--sw-text);
      background: var(--sw-danger-soft, transparent);
      border: thin solid var(--sw-danger);
      border-inline-start-width: medium;
      border-radius: var(--sw-r-sm);
      padding: calc(var(--sw-s-1) * 2.5) var(--sw-s-3);
    }
    .alertbox b {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .alertbox ol {
      margin: calc(var(--sw-s-1) * 1.5) 0 0;
      padding-inline-start: var(--sw-s-5);
      display: grid;
      gap: var(--sw-s-1);
    }
    .chk {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 767px) {
      input,
      select {
        min-block-size: 44px;
      }
      .grid {
        grid-template-columns: 1fr;
      }
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'nvr-connection-form': NvrConnectionForm;
  }
}
