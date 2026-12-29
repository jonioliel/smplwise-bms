import { LitElement, html, nothing } from 'lit';
import '../../components/sw-button';
import '../../components/sw-field';
import '../../components/sw-segmented';
import type { SegmentedChange } from '../../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-state-panel';
import '../../components/sw-table';
import type { TableColumn } from '../../components/sw-table';
import '../../electricity/elec-ui'; // elec-dialog (the electricity confirmation dialog)
import { catchUpCard, climbCard, silentCard } from '../../electricity/climb-choice';
import { ApiError, describeError } from '../../api/client';
import { ALERT_LOG_RETENTION, DEFAULT_RULES, DEFAULT_SNOOZE, HOLD_CATCH_UP, HOLD_CLIMB, HOLD_PART, TELL_CATCH_UP, TELL_SILENT, readableAlerts, water, type AlertsConfig, type LeakRules, type WaterSettingsWire } from '../../api/water';
import { waterBilling, type PriceMode, type SharedSettings, type SnoozeSettings, type Tariff, type TariffVersion } from '../../api/water-billing';
import { onWaterAccess, waterAccess, waterToday, type WaterAccess } from '../../water/access';
import { waterCss } from '../../water/styles';
import { fmtIls, priceIncVat, snoozeLabel, snoozeProblem, toMinutes } from '../../water/billing-format';
import { durationWords } from '../../water/ui';
import { fmtDate } from '../../electricity/format';
import { INFRA_SETTINGS_HREF, INFRA_WATER_SETTINGS_PARTS, configureTabs } from '../../shell/nav';
import { TabRowController } from '../../shell/tab-row';
import { wt } from '../../water/i18n';
import { SkinController } from '../../design/skin';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { dateInputLang } from '../../api/day-format';
import { ToastController } from '../../components/toast-controller';
import { confirmDialog } from '../../components/confirm-dialog';

type Section = 'prices' | 'alerts';
const MAX_CHOICES = [1440, 10080, 43200];
const PRICE = /^\d{1,6}(\.\d{1,4})?$/;
const skeletonCard = (n = 5) => html`<div class="card" aria-busy="true">${Array.from({ length: n }, () => html`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div></div>`)}</div>`;

interface VersionForm {
  tariffId: string | null;
  name: string;
  from: string;
  water: string;
  sewage: string;
  mode: PriceMode;
}

/**
 * תשתיות › מים › הגדרות (CR-WATER78 section 16, owner correction 24.10): water-specific settings only. "תעריפי מים וביוב": the tariffs with
 * their versions (בתוקף מ-, מים למ״ק, ביוב למ״ק, כולל מע״מ; a version used by an issued bill is locked and read-only), a new tariff and a new
 * version (water.manage), and the card "משותף עם החשמל" (the VAT in force, a link to the shared electricity billing settings - NO water copy
 * of VAT, business details, numbering, terms or retention). "התראות והשהיה": the offered snooze durations (add / remove), the default of the
 * main button and the maximum, saved with PUT /alerts (system.configure); the leak rules shown read-only.
 * UTIL-FOLLOWUPS-2580 (review CU2-27 b): the card "יומן ההתראות" - how many days a CLOSED alert is kept (`water.alert_log_retention_days`,
 * system.configure; read-only otherwise), saved with PUT /settings.
 * WATER-CLIMB-WARN-2810: beside the tariffs, the card "חשבון שיוצא אוטומטית" - whether an automatic bill with a doubtful climb stays a draft (water.manage).
 * METER-CATCH-UP-HOLD-2820: under it, the card "חשבון עם השלמה של מונה" - whether such a bill waits for a person, and who reads the note about it.
 */
@customElement('water-settings-page')
export class WaterSettingsPage extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  private readonly tabRow = new TabRowController(this, 'area');
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private access: WaterAccess = waterAccess();
  @state() private tariffs: Tariff[] | null = null;
  @state() private tariffsErr = false;
  @state() private shared: SharedSettings | null = null;
  @state() private cfg: AlertsConfig | null = null;
  @state() private cfgLoaded = false;
  @state() private snooze: SnoozeSettings = DEFAULT_SNOOZE;
  @state() private addN = '30';
  @state() private addU: 'min' | 'hour' | 'day' = 'min';
  @state() private snoozeErr = '';
  /** UTIL-FOLLOWUPS-2580: the module settings (null until read, or without a backend) and the retention being typed */
  @state() private mod: WaterSettingsWire | null = null;
  @state() private keepDays = '';
  @state() private keepErr = '';
  private readonly toaster = new ToastController(this, { ms: 4000 }); // CR-CMP2-SELECTS-2450 (07:F12 adoption)
  private get notice(): string {
    return this.toaster.text;
  }
  @state() private vf: VersionForm | null = null;
  @state() private vErr = '';
  @state() private busy = false;
  @state() private error = '';
  private stop?: () => void;

  static styles = [waterCss, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onWaterAccess((a) => (this.access = a));
    void this.loadPrices();
    void this.loadAlerts();
    void this.loadModule();
  }
  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private get offered() {
    return INFRA_WATER_SETTINGS_PARTS.filter((t) => t.id !== 'prices' || this.access.manage || this.access.bills);
  }

  private get section(): Section {
    const s = this.params.get('set');
    if (s === 'alerts') return 'alerts';
    if (s === 'prices') return 'prices';
    return configureTabs('infra.water.settings', this.offered)[0].id as Section;
  }

  private async loadPrices() {
    if (!this.access.manage && !this.access.bills) return;
    try {
      const [t, s] = await Promise.all([waterBilling.listTariffs(), waterBilling.sharedSettings().catch(() => null)]);
      this.tariffs = t.items;
      this.shared = s;
      this.tariffsErr = false;
    } catch {
      this.tariffsErr = true;
      this.tariffs = [];
    }
  }

  private async loadAlerts() {
    const c = await readableAlerts(true);
    this.cfg = c;
    this.snooze = c ? { ...c.snooze, durations: [...c.snooze.durations] } : { ...DEFAULT_SNOOZE, durations: [...DEFAULT_SNOOZE.durations] };
    this.cfgLoaded = true;
  }

  private flash(t: string) {
    this.toaster.show(t);
  }

  private async loadModule() {
    try {
      this.mod = await water.settings();
      const v = this.mod?.values[ALERT_LOG_RETENTION];
      this.keepDays = typeof v === 'number' ? String(v) : '';
    } catch {
      this.mod = null;
    }
  }

  private async saveKeep() {
    const range = this.mod?.ranges[ALERT_LOG_RETENTION];
    const n = Number(this.keepDays);
    if (!range || !/^\d{1,4}$/.test(this.keepDays) || n < (range.min ?? 0) || n > (range.max ?? 9999)) {
      this.keepErr = wt('logKeepRange', { min: range?.min ?? '', max: range?.max ?? '' });
      return;
    }
    if (this.busy) return;
    this.busy = true;
    this.keepErr = '';
    try {
      this.mod = await water.saveSettings({ [ALERT_LOG_RETENTION]: n });
      this.keepDays = String(this.mod.values[ALERT_LOG_RETENTION] ?? n);
      this.flash(wt('saved'));
    } catch (e) {
      this.keepErr = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  /** WATER-CLIMB-WARN-2810: the choice is saved at once, like the choice of a mode; the server keeps who changed it. */
  private async saveChoice(key: string, value: boolean) {
    if (this.busy || this.mod?.values[key] === value) return;
    this.busy = true;
    this.error = '';
    try {
      this.mod = await water.saveSettings({ [key]: value });
      this.flash(wt('saved'));
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private renderClimbCard() {
    const v = this.mod?.values[HOLD_CLIMB];
    const part = this.mod?.values[HOLD_PART];
    return typeof v === 'boolean' ? climbCard('water', { hold: v, edit: !!this.mod?.editable[HOLD_CLIMB], busy: this.busy, save: (hold) => void this.saveChoice(HOLD_CLIMB, hold),
      part: typeof part === 'boolean' ? { hold: part, save: (hold) => void this.saveChoice(HOLD_PART, hold) } : undefined }) : nothing;
  }

  private renderCatchUpCard() {
    const hold = this.mod?.values[HOLD_CATCH_UP];
    const tell = this.mod?.values[TELL_CATCH_UP];
    if (typeof hold !== 'boolean' || typeof tell !== 'boolean') return nothing;
    return catchUpCard('water', { hold, tell, edit: !!this.mod?.editable[HOLD_CATCH_UP], busy: this.busy,
      save: (c) => void ('hold' in c ? this.saveChoice(HOLD_CATCH_UP, c.hold) : this.saveChoice(TELL_CATCH_UP, c.tell)) });
  }

  private renderSilentCard() {
    const tell = this.mod?.values[TELL_SILENT];
    return typeof tell === 'boolean' ? silentCard('water', { tell, edit: !!this.mod?.editable[TELL_SILENT], busy: this.busy, save: (v) => void this.saveChoice(TELL_SILENT, v) }) : nothing;
  }

  /** UTIL-FOLLOWUPS-2580: how long a closed alert stays in the log (an open one always stays). */
  private renderLogCard() {
    const m = this.mod;
    const v = m?.values[ALERT_LOG_RETENTION];
    const range = m?.ranges[ALERT_LOG_RETENTION];
    if (!m || typeof v !== 'number' || !range) return nothing;
    const edit = !!m.editable[ALERT_LOG_RETENTION];
    const changed = this.keepDays !== String(v);
    return html`<div class="card" data-card="alert-log"><div class="hd"><b>${wt('logCard')}</b></div>
      <div class="fld"><label for="log-keep">${wt('logKeep')}</label>
        <input id="log-keep" type="number" inputmode="numeric" min=${range.min ?? ''} max=${range.max ?? ''} style="inline-size:calc(var(--sw-s-10) * 2.75)" class="ltr" data-log-keep
          aria-invalid=${this.keepErr ? 'true' : 'false'} ?disabled=${!edit} .value=${this.keepDays} @input=${(e: Event) => { this.keepDays = (e.target as HTMLInputElement).value.trim(); this.keepErr = ''; }} /></div>
      <div class="mut" style="margin-block-start:calc(var(--sw-s-1) * 1.5)">${wt('logKeepHint', { min: range.min ?? '', max: range.max ?? '' })}</div>
      ${this.keepErr ? html`<div class="msg" role="alert" data-log-keep-error>${this.keepErr}</div>` : nothing}
      ${edit ? html`<div class="row" style="margin-block-start:var(--sw-s-3)"><sw-button variant="primary" data-log-keep-save ?disabled=${this.busy || !changed} @click=${() => void this.saveKeep()}>${wt('save')}</sw-button></div>`
        : html`<div class="mut" style="margin-block-start:calc(var(--sw-s-1) * 2.5)">${wt('noConfigure')}</div>`}</div>`;
  }

  // ---------------------------------------------------------------- tariffs
  private openVersion(t: Tariff | null) {
    const cur = t?.current;
    this.vErr = '';
    this.vf = { tariffId: t?.id ?? null, name: '', from: waterToday(), /* FIX-FE3-2571 (FE3-12) */ water: cur?.water_price ?? '', sewage: cur?.sewage_price ?? '0', mode: cur?.price_mode ?? this.shared?.default_price_mode ?? 'ex_vat' };
  }

  private async saveVersion() {
    const f = this.vf;
    if (!f || this.busy) return;
    if (!f.tariffId && !f.name.trim()) return void (this.vErr = wt('errName'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.from)) return void (this.vErr = wt('errDate'));
    if (!PRICE.test(f.water.trim()) || Number(f.water) <= 0 || !PRICE.test(f.sewage.trim() || '0')) return void (this.vErr = wt('errPrice'));
    this.busy = true;
    this.vErr = '';
    try {
      const body = { effective_from: f.from, water_price: f.water.trim(), sewage_price: f.sewage.trim() || '0', price_mode: f.mode };
      if (f.tariffId) await waterBilling.addVersion(f.tariffId, body);
      else await waterBilling.createTariff({ name: f.name.trim(), ...body });
      this.vf = null;
      this.flash(wt('saved'));
      await this.loadPrices();
    } catch (e) {
      this.vErr = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private async deleteVersion(t: Tariff, v: TariffVersion) {
    if (this.busy) return;
    // LOWS-FRONTEND-2550 (review SCR-53): a price version is deleted only after a confirmation that names it (it was one tap)
    if (!(await confirmDialog({ body: wt('delVersionConfirm', { date: fmtDate(v.effective_from) }), danger: true, confirmLabel: wt('delVersion') }))) return;
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      await waterBilling.deleteVersion(t.id, v.id);
      await this.loadPrices();
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private sharedLink(): string {
    const l = this.shared?.edit_link ?? '';
    // the shared billing settings live under Settings › תשתיות; a link the shell does not route falls back to that tab
    return l.startsWith('#/system/') ? l : INFRA_SETTINGS_HREF;
  }

  /** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): a tariff's versions as the shared sw-table (bare in the tariff's card, read-only; row
   * hook `data-version`): from when (+ the current / locked chips in the shared tones), the water / sewage prices and the price with VAT
   * (LTR figures at the reading end), and a manager's delete key. */
  private versionColumns(t: Tariff, vat: string | null, manage: boolean): TableColumn<Tariff['versions'][number]>[] {
    return [
      {
        key: 'from',
        label: wt('colFrom'),
        render: (v) =>
          html`<span class="num">${fmtDate(v.effective_from)}</span> ${t.current?.id === v.id ? html`<span class="chip" data-tone="ok" data-nodot>${wt('current')}</span>` : nothing}${v.locked ? html` <span class="chip" data-nodot data-locked>${wt('locked')}</span>` : nothing}`,
      },
      { key: 'water', label: wt('colWaterM3'), kind: 'num', render: (v) => fmtIls(v.water_price) },
      { key: 'sewage', label: wt('colSewageM3'), kind: 'num', render: (v) => fmtIls(v.sewage_price) },
      {
        key: 'inc',
        label: wt('colIncVat'),
        kind: 'num',
        render: (v) => {
          const inc = v.price_inc_vat ?? priceIncVat(v.water_price, v.sewage_price, v.price_mode, t.vat_rate_percent ?? vat);
          return inc === null ? '-' : fmtIls(inc);
        },
      },
      {
        key: 'act',
        label: '',
        kind: 'actions',
        render: (v) =>
          manage && !v.locked && t.versions.length > 1
            ? html`<sw-button variant="ghost" size="sm" iconOnly icon="trash" label=${wt('delVersion')} ?disabled=${this.busy} @click=${() => void this.deleteVersion(t, v)}></sw-button>`
            : nothing,
      },
    ];
  }

  private renderPrices() {
    if (!this.access.manage && !this.access.bills) return html`<sw-state-panel state="forbidden" compact></sw-state-panel>`;
    if (this.tariffs === null) return skeletonCard();
    const vat = this.shared?.vat.current?.rate_percent ?? null;
    const manage = this.access.manage;
    const left = this.tariffsErr
      ? html`<sw-state-panel state="error" heading=${wt('loadTariffsError')} actionLabel=${wt('retry')} @action=${() => void this.loadPrices()}></sw-state-panel>`
      : html`${this.tariffs.length ? nothing : html`<sw-state-panel icon="drop" state="empty" compact heading=${wt('noTariffs')}></sw-state-panel>`}
        ${this.tariffs.map((t) => html`<div class="card flush" data-tariff=${t.id}>
          <div class="hd" style="padding:14px 16px 0"><b>${t.name}</b><span class="sp"></span><span class="mut">${wt('usedBy', { n: t.used_by })}</span>
            ${manage ? html`<sw-button size="sm" data-new-version @click=${() => this.openVersion(t)}>${wt('newVersion')}</sw-button>` : nothing}</div>
          <sw-table bare static-rows class="t" .columns=${this.versionColumns(t, vat, manage) as unknown as TableColumn[]} .rows=${t.versions as unknown as Record<string, unknown>[]}
            .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-version': String(r.id) })}></sw-table></div>`)}
        ${manage ? html`<sw-button icon="plus" style="align-self:flex-start" data-new-tariff @click=${() => this.openVersion(null)}>${wt('newTariff')}</sw-button>` : nothing}`;
    const right = html`<div class="card" data-card="shared"><div class="hd"><b>${wt('sharedTitle')}</b></div>
      <div class="mut" style="margin-block-end:10px">${wt('sharedNote')}</div>
      <dl class="kv"><dt>${wt('vatInForce')}</dt><dd class="num" data-vat>${vat === null ? '-' : `${vat}%`}</dd></dl>
      <a class="btn sm" style="margin-block-start:10px;align-self:flex-start" href=${this.sharedLink()} data-shared-link>${wt('toShared')}</a></div>${this.renderClimbCard()}${this.renderCatchUpCard()}${this.renderSilentCard()}`;
    return html`<div class="cols side"><div class="col">${left}${this.error ? html`<div class="alert err" role="alert">${this.error}</div>` : nothing}</div><div class="col">${right}</div></div>`;
  }

  private renderVersionDialog() {
    const f = this.vf;
    if (!f) return nothing;
    const set = (k: keyof VersionForm, v: string) => (this.vf = { ...f, [k]: v } as VersionForm);
    return html`<elec-dialog open heading=${f.tariffId ? wt('newVersion') : wt('newTariff')} data-dialog="version" @close=${() => (this.vf = null)}>
      <div class="formgrid">
        ${f.tariffId ? nothing : html`<sw-field class="fld wide" label=${wt('tariffName')}><input id="wtn" data-tariff-name .value=${f.name} @input=${(e: Event) => set('name', (e.target as HTMLInputElement).value)} /></sw-field>`}
        <sw-field class="fld" label=${wt('colFrom')}><input id="wtf" type="date" lang=${dateInputLang()} class="ltr" .value=${f.from} @change=${(e: Event) => set('from', (e.target as HTMLInputElement).value)} /></sw-field>
        <div class="fld"><span class="lbl">${wt('priceMode')}</span><sw-segmented label=${wt('priceMode')} value=${f.mode} @change=${(e: CustomEvent<SegmentedChange>) => set('mode', e.detail.value as 'ex_vat' | 'inc_vat')}
          .options=${[{ value: 'ex_vat', label: wt('modeEx') }, { value: 'inc_vat', label: wt('modeInc') }]}></sw-segmented></div>
        <sw-field class="fld" label=${wt('colWaterM3')} unit="₪"><input id="wtw" class="ltr" inputmode="decimal" data-water-price .value=${f.water} @input=${(e: Event) => set('water', (e.target as HTMLInputElement).value)} /></sw-field>
        <sw-field class="fld" label=${wt('colSewageM3')} unit="₪"><input id="wts" class="ltr" inputmode="decimal" data-sewage-price .value=${f.sewage} @input=${(e: Event) => set('sewage', (e.target as HTMLInputElement).value)} /></sw-field>
      </div>
      ${this.vErr ? html`<div class="alert err" role="alert">${this.vErr}</div>` : nothing}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${() => void this.saveVersion()}>${wt('save')}</sw-button>
      <sw-button slot="actions" @click=${() => (this.vf = null)}>${wt('cancel')}</sw-button>
    </elec-dialog>`;
  }

  // ---------------------------------------------------------------- the snooze
  private setSnooze(s: SnoozeSettings) {
    this.snooze = s;
    this.snoozeErr = snoozeProblem(s) ?? '';
  }

  private addDuration() {
    const v = toMinutes(Number(this.addN), this.addU);
    if (!Number.isFinite(v) || v <= 0 || this.snooze.durations.includes(v)) return;
    this.setSnooze({ ...this.snooze, durations: [...this.snooze.durations, v].sort((a, b) => a - b) });
  }

  private removeDuration(m: number) {
    const s = this.snooze;
    if (s.durations.length < 2) return void (this.snoozeErr = wt('keepOne'));
    const durations = s.durations.filter((x) => x !== m);
    this.setSnooze({ ...s, durations, default: durations.includes(s.default) ? s.default : durations[0] });
  }

  private async saveSnooze() {
    if (!this.cfg) return; // FIX-FE3-2571 (FE3-04): nothing read, nothing to save over
    const p = snoozeProblem(this.snooze);
    if (p) return void (this.snoozeErr = p);
    if (this.busy) return;
    this.busy = true;
    this.snoozeErr = '';
    try {
      const r = await water.saveSnooze(this.snooze, this.cfg?.row_version);
      this.cfg = this.cfg ? { ...this.cfg, snooze: r.snooze, row_version: r.row_version } : r;
      await readableAlerts(true);
      this.flash(wt('saved'));
    } catch (e) {
      this.snoozeErr = e instanceof ApiError && e.code === 'revision_conflict' ? wt('conflict') : describeError(e);
      if (e instanceof ApiError && e.code === 'revision_conflict') await this.loadAlerts();
    } finally {
      this.busy = false;
    }
  }

  private renderAlerts() {
    if (!this.cfgLoaded) return skeletonCard();
    // FIX-FE3-2571 (FE3-04): the stored settings could not be read (the read needs water.manage, the write system.configure): never
    // show the built-in defaults as if they were stored, and never offer to save them over the real ones
    if (!this.cfg) {
      return html`<div class="card" data-card="snooze" data-sn-unreadable><div class="hd"><b>${wt('snoozeCard')}</b></div><div class="mut">${wt('alertsUnreadable')}</div></div>`;
    }
    const edit = this.access.configure && (this.cfg?.can_edit ?? true);
    const s = this.snooze;
    const r: LeakRules = this.cfg?.rules ?? DEFAULT_RULES;
    const maxes = [...new Set([...MAX_CHOICES, s.max])].sort((a, b) => a - b);
    const changed = JSON.stringify(s) !== JSON.stringify(this.cfg?.snooze ?? DEFAULT_SNOOZE);
    return html`<div class="cols side"><div class="col"><div class="card" data-card="snooze"><div class="hd"><b>${wt('snoozeCard')}</b></div>
        <div class="fld"><span class="lbl">${wt('snoozeDurations')}</span><div class="chips-ed" data-sn-chips>
          ${s.durations.map((m) => html`<span class="chip nodot" data-duration=${m}>${snoozeLabel(m)}${edit ? html`<button type="button" aria-label=${wt('removeDuration', { d: snoozeLabel(m) })} data-sn-del=${m} @click=${() => this.removeDuration(m)}><sw-icon name="close" size="13"></sw-icon></button>` : nothing}</span>`)}
          ${edit ? html`<span class="row" style="gap:6px;flex-wrap:nowrap"><input type="number" min="1" aria-label=${wt('snoozeAddValue')} style="inline-size:76px" data-sn-n .value=${this.addN} @input=${(e: Event) => (this.addN = (e.target as HTMLInputElement).value)} />
            <select aria-label=${wt('snoozeUnit')} style="inline-size:96px" data-sn-u @change=${(e: Event) => (this.addU = (e.target as HTMLSelectElement).value as 'min' | 'hour' | 'day')}>
              <option value="min" .selected=${this.addU === 'min'}>${wt('uMin')}</option><option value="hour" .selected=${this.addU === 'hour'}>${wt('uHour')}</option><option value="day" .selected=${this.addU === 'day'}>${wt('uDay')}</option></select>
            <sw-button size="sm" data-sn-add @click=${() => this.addDuration()}>${wt('add')}</sw-button></span>` : nothing}</div></div>
        <div class="formgrid" style="margin-block-start:12px">
          <div class="fld"><label for="sn-def">${wt('snoozeDefault')}</label><select id="sn-def" data-sn-def ?disabled=${!edit} @change=${(e: Event) => this.setSnooze({ ...s, default: Number((e.target as HTMLSelectElement).value) })}>${s.durations.map((m) => html`<option value=${m} .selected=${m === s.default}>${snoozeLabel(m)}</option>`)}</select></div>
          <div class="fld"><label for="sn-max">${wt('snoozeMax')}</label><select id="sn-max" data-sn-max ?disabled=${!edit} @change=${(e: Event) => this.setSnooze({ ...s, max: Number((e.target as HTMLSelectElement).value) })}>${maxes.map((m) => html`<option value=${m} .selected=${m === s.max}>${snoozeLabel(m)}</option>`)}</select></div>
        </div>
        ${this.snoozeErr ? html`<div class="msg" role="alert" data-sn-error>${this.snoozeErr}</div>` : nothing}
        ${edit ? html`<div class="row" style="margin-block-start:12px"><sw-button variant="primary" data-sn-save ?disabled=${this.busy || !changed || !!snoozeProblem(s)} @click=${() => void this.saveSnooze()}>${wt('save')}</sw-button></div>` : html`<div class="mut" style="margin-block-start:calc(var(--sw-s-1) * 2.5)">${wt('noConfigure')}</div>`}
      </div></div>
      <div class="col"><div class="card" data-card="rules"><div class="hd"><b>${wt('rulesCard')}</b></div><dl class="kv">
        <dt>${wt('rWindow')}</dt><dd class="num">${r.night_from}-${r.night_to}</dd><dt>${wt('rThreshold')}</dt><dd>${r.night_min_lph} ${wt('lph')}</dd><dt>${wt('rDuration')}</dt><dd>${durationWords(r.night_min_intervals * 15)}</dd></dl>
        <div class="mut" style="margin-block-start:var(--sw-s-2)">${wt('rulesReadonly')}</div></div>${this.renderLogCard()}</div></div>`;
  }

  render() {
    if (!this.access.manage && !this.access.configure) return html`<sw-state-panel state="forbidden" data-water="settings" data-state="forbidden"></sw-state-panel>`;
    const sec = this.section;
    return html`<div class="page" data-water="settings" data-state="ready" data-section=${sec}>
      ${this.tabRow.row({ section: 'infra.water.settings', label: wt('sections'), at: sec, items: this.offered.map((t) => ({ ...t, href: `#/infra/water/settings?set=${t.id}`, attrs: { 'data-set': t.id } })) })}
      ${this.notice ? html`<div class="notice" role="status" data-notice>${this.notice}</div>` : nothing}
      ${sec === 'prices' ? this.renderPrices() : this.renderAlerts()}
      ${this.renderVersionDialog()}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'water-settings-page': WaterSettingsPage;
  }
}
