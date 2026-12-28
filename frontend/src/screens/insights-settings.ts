import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { toggled } from '../components/sw-toggle';
import { confirmDialog } from '../components/confirm-dialog';
import '../components/sw-checkbox';
import { checkedOf } from '../components/sw-checkbox-logic';
import '../components/sw-dialog';
import '../components/sw-icon';
import '../components/sw-state-panel';
import '../components/sw-table';
import '../insights/viewing-delivery';
import { SharedEdit, part } from '../components/shared-edit';
import { conflictBox } from '../components/edit-conflict-box';
import { noRow, yesNo } from '../components/edit-words';
import type { RowForm } from '../components/shared-rows';
import { DELIVERY_FIELDS, deliveryForm, type DeliveryForm, type DeliveryKey } from '../insights/delivery-edit';
import type { TableColumn } from '../components/sw-table';
import { ApiError } from '../api/client';
import { dateInputLang } from '../api/day-format';
import { listEntities, type HaEntity } from '../api/ha';
import {
  fieldErrors, getDelivery, getSettings, changeDelivery, changeSettings, isOff, isSetupIncomplete, putSwitches, retryDelivery, RUNS_MODES, SECTION_IDS, sendDeliveryTest, switchDelivery, SWITCH_KEYS,
  type DeliveryAnswer, type DeliveryLogRow, type DeliveryRecipient, type DeliveryTestResult, type DoorPair, type RunsMode, type SectionId,
  type SettingsAnswer, type SwitchKey,
} from '../api/insights';
import { refreshInsightsVisibility } from '../insights/access';
import { BOUNDS, fieldHint, fmtWhen, hasField, logRowView, monthLabel, numErrors, reasonWords, type NumKey } from '../insights/model';
import { draftOf, editSettings, numOf, openSettings, pairTaken, readSettings, savedSettings, settingsBody, withPair, type PairEdit, type SettingsDraft, type SettingsEdit } from '../insights/settings-edit';
import { insightCss } from '../insights/styles';
import { retryMonths, unknownMonths } from '../insights/viewing-delivery-logic';
import { ix, type IxKey } from '../i18n/insights';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { leadReserveStyles } from '../styles/lead-reserve';

const SWITCH_LABEL: Record<SwitchKey, IxKey> = { 'insights.doors.enabled': 'swDoors', 'insights.waste.enabled': 'swWaste', 'reports.building.enabled': 'swReport' };
const DOOR_CLASSES = ['door', 'window', 'opening', 'garage_door'];
const REX_DOMAINS = ['binary_sensor', 'button', 'input_button', 'event'];
const WASTE_DOMAINS = ['light', 'climate', 'fan', 'switch'];
const NUM_ORDER: { k: NumKey; label: IxKey }[] = [
  { k: 'min_open_s', label: 'fMinOpen' }, { k: 'before_s', label: 'fBefore' }, { k: 'after_s', label: 'fAfter' },
  { k: 'empty_after_min', label: 'fEmptyAfter' }, { k: 'min_waste_min', label: 'fMinWaste' }, { k: 'night_min_min', label: 'fNightMin' },
  { k: 'energy_factor', label: 'fFactor' }, { k: 'energy_min_kwh', label: 'fMinKwh' }, { k: 'baseline_weeks', label: 'fWeeks' }, { k: 'baseline_min_coverage', label: 'fCoverage' },
  { k: 'min_run_s', label: 'fMinRun' },
];

const label = (e: HaEntity | undefined): string => (e ? [e.name || e.original_name || ix('device'), e.area_name].filter(Boolean).join(' · ') : '-');

const HEBREW = 'עברית'; // i18n-keep: the Hebrew language's own name, the same in the list and in what another manager chose

/**
 * הגדרות › תשתיות › תובנות ודוחות (CR-INSIGHT215): the three switches (each off until the owner turns it on), the door pairs (explicit: a door
 * sensor with its lock and exit inputs), every threshold of the algorithms with the server's bounds, the default sections of the report, who sees
 * the generator's run counts in it, and the scheduled monthly delivery (off until it is set up AND switched on by a system administrator).
 * The whole document is validated by the server; a 422 names the field and the input shows its range. insights.manage; a switch also needs
 * system.configure.
 */
@customElement('insights-settings')
export class InsightsSettings extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private ans: SettingsAnswer | null = null;
  /** LOST-EDITS-REST-B-2830: the open form of the thresholds, the pairs and the sections; it stands on `ans` as it was last read */
  private edit: SettingsEdit | null = null;
  /** the last save was refused because somebody else saved meanwhile */
  @state() private stale = false;
  @state() private phase: 'loading' | 'ready' | 'error' | 'forbidden' = 'loading';
  @state() private bad: string[] = [];
  @state() private note: { tone: 'ok' | 'bad'; text: string } | null = null;
  @state() private busy = false;
  @state() private entities: HaEntity[] | null = null;
  @state() private entitiesError = false;
  @state() private editing: PairEdit | null = null;
  @state() private del: DeliveryAnswer | null = null;
  /** LOST-EDITS-REST-2830: the delivery's open form; it stands on `del` as it was last read */
  private delForm: SharedEdit<DeliveryForm, DeliveryKey> | null = null;
  /** the last save was refused because somebody else saved meanwhile */
  @state() private delStale = false;
  @state() private delBusy = false;
  @state() private delBad: string[] = [];
  @state() private delNote: { tone: 'ok' | 'bad'; text: string } | null = null;
  // MONTHLY-REPORT-EMAIL-2650: the recipients table, the test send and the delivery log
  @state() private delAllPeople = false;
  @state() private delAllLog = false;
  @state() private testTo = 'me';
  @state() private testBusy = false;
  @state() private testResult: DeliveryTestResult | { error: string } | null = null;
  @state() private retryBusy = false;

  static styles = [insightCss, bubbleChrome, leadReserveStyles];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    this.phase = 'loading';
    try {
      this.ans = await getSettings();
      this.edit = openSettings(this.ans.settings);
      this.stale = false;
      this.phase = 'ready';
      void this.loadEntities();
      void this.loadDelivery();
    } catch (e) {
      this.phase = e instanceof ApiError && (e.status === 403 || e.status === 404) ? 'forbidden' : 'error';
    }
  }

  /** The delivery card exists only while the report is switched on (a switched-off part answers the uniform 404). */
  private async loadDelivery() {
    try {
      this.delForm = null;
      this.showDelivery(await getDelivery());
    } catch (e) {
      this.del = null;
      if (!isOff(e)) this.delNote = { tone: 'bad', text: ix('errorTitle') };
    }
  }

  /** Review 2: after the section choice is saved the delivery sends every chosen section - only the held list is read again (an unsaved
   * edit of the delivery card stays). */
  private async refreshHeld() {
    if (!this.del) return;
    try {
      const d = await getDelivery();
      if (this.del) this.del = { ...this.del, held_sections: d.held_sections };
    } catch {
      /* the line stays until the next load */
    }
  }

  private async loadEntities() {
    try {
      const parts = await Promise.all(['binary_sensor', 'lock', 'button', 'input_button', 'event'].map((domain) => listEntities({ domain, limit: 1000 })));
      this.entities = parts.flatMap((p) => p.entities);
    } catch {
      this.entitiesError = true;
    }
  }

  private byId(id: string | null): HaEntity | undefined {
    return id ? this.entities?.find((e) => e.entity_id === id) : undefined;
  }

  private get form(): SettingsDraft | null {
    return this.edit && draftOf(this.edit);
  }

  private change(p: Partial<SettingsDraft>) {
    if (!this.edit) return;
    editSettings(this.edit, { ...draftOf(this.edit), ...p });
    this.stale = false;
    this.requestUpdate();
  }

  private async save() {
    const edit = this.edit;
    if (!this.ans || !edit || edit.both.length || this.busy) return;
    const [sent, body] = [edit.draft, settingsBody(edit)];
    this.busy = true;
    this.stale = false;
    this.note = null;
    this.bad = [];
    try {
      this.ans = await changeSettings(body.changes, body.was);
      savedSettings(edit, sent, this.ans.settings);
      this.note = { tone: 'ok', text: ix('saved') };
      void refreshInsightsVisibility();
      void this.refreshHeld();
    } catch (e) {
      const now = e instanceof ApiError && e.code === 'changed_meanwhile' ? await getSettings().catch(() => null) : null;
      if (now) {
        this.ans = now;
        readSettings(edit, now.settings);
        this.stale = true; // the page says what was changed and what to choose
      } else {
        this.bad = fieldErrors(e);
        this.note = { tone: 'bad', text: ix('saveFailed') };
      }
    } finally {
      this.busy = false;
    }
  }

  private async flip(key: SwitchKey, on: boolean) {
    if (!this.ans) return;
    this.busy = true;
    try {
      this.ans = await putSwitches({ [key]: on });
      if (this.edit) readSettings(this.edit, this.ans.settings);
      void refreshInsightsVisibility();
      if (key === 'reports.building.enabled') void this.loadDelivery();
    } catch {
      this.note = { tone: 'bad', text: ix('saveFailed') };
    } finally {
      this.busy = false;
    }
  }

  private setNum(k: NumKey, v: string) {
    if (this.form) this.change({ nums: { ...this.form.nums, [k]: v } });
  }
  private toggleIn(list: string[], v: string): string[] {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }

  private switchesCard() {
    const a = this.ans!;
    return html`<div class="card" data-switches>${SWITCH_KEYS.map(
      (k) => html`<div class="sw"><span class="title">${ix(SWITCH_LABEL[k])}</span>
        <sw-toggle controlled data-switch=${k} .checked=${a.switches[k]} ?disabled=${!a.can_switch || this.busy} label=${ix(SWITCH_LABEL[k])} labelHidden
          @change=${(e: CustomEvent<{ checked: boolean }>) => void this.flip(k, e.detail.checked)}></sw-toggle></div>`,
    )}${a.can_switch ? nothing : html`<div class="sw"><span class="muted">${ix('switchNeedsAdmin')}</span></div>`}</div>`;
  }

  private pairsCard() {
    const f = this.form!;
    const err = hasField(this.bad, 'doors.pairs');
    return html`<div class="card" data-pairs><div class="ch-h"><h2>${ix('pairsTitle')}</h2>
        <button class="btn" data-pair-new @click=${() => (this.editing = { door: '', pair: { sensor_entity_id: '', lock_entity_id: null, rex_entity_ids: [], invert: false } })}><sw-icon name="plus"></sw-icon>${ix('newPair')}</button></div>
      ${err ? html`<div class="pad ferr">${ix('fieldInvalid')}</div>` : nothing}
      ${f.pairs.length ? html`<div class="tw"><table><thead><tr><th>${ix('pairDoor')}</th><th>${ix('pairLock')}</th><th class="hide-m">${ix('pairRex')}</th><th></th></tr></thead>
        <tbody class="click">${f.pairs.map((p, i) => html`<tr class="hit" data-pair-row tabindex="0" aria-label=${ix('pairEdit')} @click=${() => (this.editing = { door: p.sensor_entity_id, pair: { ...p, rex_entity_ids: [...p.rex_entity_ids] } })}
          @keydown=${(e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); this.editing = { door: p.sensor_entity_id, pair: { ...p, rex_entity_ids: [...p.rex_entity_ids] } }; } }}>
          <td class="title">${label(this.byId(p.sensor_entity_id))}</td><td>${p.lock_entity_id ? label(this.byId(p.lock_entity_id)) : html`<span class="muted">-</span>`}</td>
          <td class="hide-m">${p.rex_entity_ids.length ? p.rex_entity_ids.map((r) => label(this.byId(r))).join(', ') : html`<span class="muted">-</span>`}</td>
          <td class="n"><button class="btn icon" data-pair-remove aria-label=${ix('pairRemove')} title=${ix('pairRemove')} @click=${(e: Event) => { e.stopPropagation(); this.change({ pairs: f.pairs.filter((_, j) => j !== i) }); }}><sw-icon name="trash" size="16"></sw-icon></button></td></tr>`)}</tbody></table></div>` : nothing}</div>`;
  }

  private thresholds() {
    const f = this.form!;
    const errs = numErrors(this.bad);
    const nightBad = hasField(this.bad, 'waste.night_from') || hasField(this.bad, 'waste.night_to');
    return html`<div class="card" data-thresholds><div class="ch-h"><h2>${ix('thresholds')}</h2></div><div class="fields">
      ${NUM_ORDER.map(({ k, label: l }) => html`<label>${ix(l)}<input class="inp ${errs.has(k) ? 'err' : ''}" data-field=${k} inputmode="decimal" .value=${f.nums[k]} aria-invalid=${errs.has(k)}
        @input=${(e: Event) => this.setNum(k, (e.target as HTMLInputElement).value)} />${errs.has(k) ? html`<span class="ferr" data-field-error=${k}>${fieldHint(k)}</span>` : nothing}</label>`)}
      <label class="wide2">${ix('fNight')}<span class="row" style="gap:6px"><input class="inp ${nightBad ? 'err' : ''}" type="time" lang=${dateInputLang()} data-field="night_from" .value=${f.nightFrom} @input=${(e: Event) => this.change({ nightFrom: (e.target as HTMLInputElement).value })} />
        <span class="muted">-</span><input class="inp ${nightBad ? 'err' : ''}" type="time" lang=${dateInputLang()} data-field="night_to" .value=${f.nightTo} @input=${(e: Event) => this.change({ nightTo: (e.target as HTMLInputElement).value })} /></span>
        ${nightBad ? html`<span class="ferr" data-field-error="night">${ix('fieldInvalid')}</span>` : nothing}</label>
      <label class="wide2">${ix('fDomains')}<span class="checks">${WASTE_DOMAINS.map((d) => html`<label><input type="checkbox" data-domain=${d} .checked=${f.domains.includes(d)} @change=${() => this.change({ domains: this.toggleIn(f.domains, d) })} />${ix(`dom_${d}` as IxKey)}</label>`)}</span>
        ${hasField(this.bad, 'waste.domains') ? html`<span class="ferr">${ix('fieldInvalid')}</span>` : nothing}</label></div></div>`;
  }

  private sectionsCard() {
    // review 2: one quiet line while sections a newer version added wait for this choice (the monthly mail does not send them before)
    const { sections, runs } = this.form!;
    const held = this.del?.held_sections.length ? html`<div class="muted sections-new" data-sections-new>${ix('sectionsNew')}</div>` : nothing;
    return html`<div class="card" data-default-sections><div class="ch-h"><h2>${ix('sectionsGroup')}</h2></div><div class="pad">${held}<span class="checks">${SECTION_IDS.map(
      (s) => html`<label><input type="checkbox" data-section=${s} .checked=${sections.includes(s)} @change=${() => { const n = this.toggleIn(sections, s) as SectionId[]; if (n.length) this.change({ sections: n }); else this.requestUpdate(); }} />${ix(`sec_${s}` as IxKey)}</label>`,
    )}</span>
      <label class="formrow" style="margin-block-start:12px">${ix('runsModeTitle')}<select class="inp" data-runs-mode @change=${(e: Event) => this.change({ runs: (e.target as HTMLSelectElement).value as RunsMode })}>
        ${RUNS_MODES.map((m) => html`<option value=${m} ?selected=${m === runs}>${ix(`runs_${m}` as IxKey)}</option>`)}</select>
        ${hasField(this.bad, 'report.generator_runs') ? html`<span class="ferr">${ix('fieldInvalid')}</span>` : nothing}</label></div></div>`;
  }

  /** What somebody else saved meanwhile, under the heading and above the cards: the save key of the page is there. */
  private meanwhile(e: SettingsEdit) {
    if (!e.theirs.length && !e.both.length && !this.stale) return nothing;
    const text: Record<string, IxKey> = { 'waste.night_from': 'fNight', 'waste.night_to': 'fNight', 'waste.domains': 'fDomains', 'report.sections': 'sectionsGroup', 'report.generator_runs': 'runsModeTitle' };
    const labelOf = (f: string): string => {
      return e.isPlain(f) ? ix(text[f] ?? NUM_ORDER.find((n) => n.k === numOf(f))!.label) : label(this.byId(e.named(f)!.sensor_entity_id));
    };
    const value = (f: string, of: RowForm): string => {
      if (e.isPlain(f)) {
        const v = of[f];
        if (Array.isArray(v)) return v.map((x: string) => ix(`${f === 'waste.domains' ? 'dom' : 'sec'}_${x}` as IxKey)).join(', ');
        return f === 'report.generator_runs' ? ix(`runs_${v as RunsMode}` as IxKey) : String(v);
      }
      const p = e.row(f, of);
      return p ? `${ix('pairLock')}: ${label(this.byId(p.lock_entity_id))} · ${ix('pairRex')}: ${p.rex_entity_ids.map((r) => label(this.byId(r))).join(', ') || '-'} · ${ix('pairInvert')}: ${yesNo(p.invert)}` : noRow();
    };
    return html`<div style="margin-block-end:14px" data-settings-meanwhile>${conflictBox(e, { label: labelOf, value, disabled: this.busy, refused: this.stale, chosen: () => this.requestUpdate() })}</div>`;
  }

  private pairDialog() {
    const ed = this.editing;
    if (!ed) return nothing;
    const ents = this.entities ?? [];
    const doors = ents.filter((e) => e.domain === 'binary_sensor' && (e.device_class === null || DOOR_CLASSES.includes(e.device_class)));
    const locks = ents.filter((e) => e.domain === 'lock');
    const rex = ents.filter((e) => REX_DOMAINS.includes(e.domain) && e.entity_id !== ed.pair.sensor_entity_id);
    const set = (patch: Partial<DoorPair>) => (this.editing = { ...ed, pair: { ...ed.pair, ...patch } });
    const taken = pairTaken(this.form!.pairs, ed);
    const ok = !!ed.pair.sensor_entity_id && !taken;
    return html`<sw-dialog open heading=${ix('pairEdit')} @close=${() => (this.editing = null)}>
      ${this.entitiesError ? html`<div class="banner bad" role="alert">${ix('pairsLoadError')}</div>` : nothing}
      <div class="formrow">${ix('pairDoor')}<select class="inp ${taken ? 'err' : ''}" data-pair-door aria-label=${ix('pairDoor')} aria-invalid=${taken} aria-describedby=${taken ? 'pair-taken' : nothing} @change=${(e: Event) => set({ sensor_entity_id: (e.target as HTMLSelectElement).value })}>
        <option value="" ?selected=${!ed.pair.sensor_entity_id}></option>${doors.map((d) => html`<option value=${d.entity_id} ?selected=${d.entity_id === ed.pair.sensor_entity_id}>${label(d)}</option>`)}</select>
        ${taken ? html`<span class="ferr" id="pair-taken" role="alert" data-pair-taken>${ix('pairTaken')}</span>` : nothing}</div>
      <div class="formrow">${ix('pairLock')}<select class="inp" data-pair-lock aria-label=${ix('pairLock')} @change=${(e: Event) => set({ lock_entity_id: (e.target as HTMLSelectElement).value || null })}>
        <option value="" ?selected=${!ed.pair.lock_entity_id}>${ix('pairNoLock')}</option>${locks.map((d) => html`<option value=${d.entity_id} ?selected=${d.entity_id === ed.pair.lock_entity_id}>${label(d)}</option>`)}</select></div>
      <div class="formrow">${ix('pairRex')}<div class="checks scrollbox">${rex.map((d) => html`<label><input type="checkbox" data-pair-rex .checked=${ed.pair.rex_entity_ids.includes(d.entity_id)}
        ?disabled=${!ed.pair.rex_entity_ids.includes(d.entity_id) && ed.pair.rex_entity_ids.length >= 4}
        @change=${() => set({ rex_entity_ids: this.toggleIn(ed.pair.rex_entity_ids, d.entity_id) })} />${label(d)}</label>`)}</div></div>
      <label class="checks"><span><sw-toggle size="sm" labelHidden in-label label=${ix('pairInvert')} data-pair-invert .checked=${ed.pair.invert} @change=${(e: Event) => set({ invert: toggled(e) })}></sw-toggle> ${ix('pairInvert')}</span></label>
      <div slot="footer" class="row"><button class="btn pri" data-pair-ok ?disabled=${!ok} @click=${() => {
        this.change({ pairs: withPair(this.form!.pairs, ed) });
        this.editing = null;
      }}>${ix('pairAdd')}</button><button class="btn" @click=${() => (this.editing = null)}>${ix('close')}</button></div></sw-dialog>`;
  }

  // ---------------------------------------------------------------- the scheduled monthly delivery

  private dv<K extends DeliveryKey>(k: K): DeliveryForm[K] {
    return this.delForm!.draft[k];
  }
  private setDel(change: Partial<DeliveryForm>) {
    this.delForm?.set(change);
    this.delStale = false;
    this.delNote = null;
    this.requestUpdate();
  }
  /** What is saved now, whenever it is read: with something unsaved on the screen it comes in under it (LOST-EDITS-REST-2830). */
  private showDelivery(d: DeliveryAnswer) {
    this.del = d;
    if (this.delForm && (this.delForm.changed.length || this.delForm.both.length)) this.delForm.moved(deliveryForm(d));
    else this.delForm = new SharedEdit(DELIVERY_FIELDS, deliveryForm(d));
  }

  /** `enabled` = the switch, which is locked while something is unsaved; otherwise only what the form changed is sent. */
  private async saveDelivery(enabled?: boolean) {
    const form = this.delForm;
    if (!this.del || !form || this.delBusy || (enabled === undefined && !form.ready)) return;
    this.delBusy = true;
    this.delNote = null;
    this.delStale = false;
    this.delBad = [];
    try {
      if (enabled === undefined) {
        const [sent, which] = [form.draft, form.changed];
        this.del = await changeDelivery(part(DELIVERY_FIELDS, which, sent), part(DELIVERY_FIELDS, which, form.base));
        form.saved(sent, deliveryForm(this.del));
      } else this.showDelivery(await switchDelivery(enabled));
      this.delNote = { tone: 'ok', text: ix(enabled === true ? 'deliveryTurnedOn' : enabled === false ? 'deliveryTurnedOff' : 'deliverySaved') };
    } catch (e) {
      const now = e instanceof ApiError && e.code === 'changed_meanwhile' ? await getDelivery().catch(() => null) : null;
      if (now) {
        this.showDelivery(now);
        this.delStale = true; // the form says what was changed and what to choose
        return;
      }
      this.delBad = fieldErrors(e);
      this.delNote = { tone: 'bad', text: ix(isSetupIncomplete(e) ? 'deliverySetupMissing' : 'deliveryFailed') };
    } finally {
      this.delBusy = false;
    }
  }

  /** SHIFT-AUTO-2670: the viewing report's switch is stored at once, like the building report's (nothing else is unsaved then: the switch is
   * locked while there are edits). */
  private async saveViewing(on: boolean) {
    this.setDel({ viewing: on });
    await this.saveDelivery();
    if (this.delNote?.tone === 'ok') this.delNote = { tone: 'ok', text: ix(on ? 'viewingTurnedOn' : 'viewingTurnedOff') };
    else this.delForm?.set({ viewing: this.delForm.base.viewing });
  }

  private deliveryMeanwhile(d: DeliveryAnswer) {
    const label: Record<DeliveryKey, string> = {
      dom: ix('deliveryDom'), at: ix('deliveryAt'), lang: ix('deliveryLang'), email: ix('deliveryNotifyAddresses'), attach_pdf: ix('deliveryAttach'), attach_certificate: ix('deliveryCertificate'),
      users: ix('chWhatsapp'), email_users: ix('colOwnMail'), viewing: ix('viewingTitle'), viewing_users: `${ix('viewingTitle')} · ${ix('deliveryRecipients')}`,
    };
    const names = new Map([...d.recipients, ...(d.viewing?.recipients ?? [])].map((u) => [u.id, u.name]));
    const value = (f: DeliveryKey, v: DeliveryForm): string => {
      const x = v[f];
      if (f === 'lang') return x === 'recipient' ? ix('deliveryLangRecipient') : x === 'he' ? HEBREW : 'English';
      return Array.isArray(x) ? x.map((id) => names.get(id) ?? id).join(', ') : typeof x === 'boolean' ? yesNo(x) : String(x);
    };
    return conflictBox(this.delForm!, { label: (f) => label[f], value, disabled: this.delBusy, refused: this.delStale, chosen: () => this.requestUpdate() });
  }

  private viewingPart(d: DeliveryAnswer, dirty: boolean) {
    if (!d.viewing) return nothing;
    return html`<viewing-delivery data-viewing .info=${d.viewing} .users=${this.dv('viewing_users')} ?locked=${this.delBusy || dirty} ?canEnable=${d.can_enable} ?mailReady=${d.email_ready}
      .meEmail=${d.me_email} @viewing-users=${(e: CustomEvent<{ users: string[] }>) => this.setDel({ viewing_users: e.detail.users })}
      @viewing-switch=${(e: CustomEvent<{ on: boolean }>) => void this.saveViewing(e.detail.on)}
      @viewing-tested=${() => void getDelivery().then((x) => this.showDelivery(x), () => undefined)}></viewing-delivery>`;
  }

  private async sendTest() {
    if (!this.del || this.testBusy) return;
    this.testBusy = true;
    this.testResult = null;
    try {
      this.testResult = await sendDeliveryTest(this.testTo);
      const now = await getDelivery().catch(() => null);
      if (now) this.showDelivery(now);
    } catch (e) {
      const code = e instanceof ApiError ? String(e.body.code ?? '') : '';
      this.testResult = { error: code === 'rate_limited' || code === 'no_address' || code === 'email_not_configured' || code === 'not_permitted' ? code : 'failed' };
    } finally {
      this.testBusy = false;
    }
  }

  private async retryMonth(month: string, includeUnknown: boolean, unknown = 0) {
    if (!this.del || this.retryBusy) return;
    // review 11: a report that may have arrived goes out again only when the manager says so on purpose - it can duplicate
    if (includeUnknown && !(await confirmDialog({ body: ix('logRetryUnknownConfirm', { n: unknown }), confirmLabel: ix('logRetryUnknownGo') }))) return;
    this.retryBusy = true;
    try {
      const ans = await retryDelivery(month, includeUnknown);
      const { queued, ...view } = ans;
      this.showDelivery(view);
      this.delNote = { tone: 'ok', text: ix('logRetried', { n: queued }) };
    } catch {
      this.delNote = { tone: 'bad', text: ix('logRetryFailed') };
    } finally {
      this.retryBusy = false;
    }
  }

  private problemText(p: string): string {
    return p === 'no_channel' || p === 'email_not_configured' || p === 'no_recipients' || p === 'report_off' || p === 'viewing_no_recipients' ? ix(`problem_${p}` as IxKey) : p;
  }

  /** The people the report can go to: holders of the report permission only (review 6: the server lists only them and people already
   * chosen; the rest are a count). The shared table; a person is picked for his own e-mail and / or WhatsApp with the shared selection
   * box (a pick, not a setting). */
  private recipientsTable(d: DeliveryAnswer) {
    const people = d.recipients;
    const others = d.ineligible;
    const LIMIT = 6;
    const shown = this.delAllPeople ? people : people.slice(0, LIMIT);
    const sub = (text: string) => html`<span class="t2">${text}</span>`;
    const cols: TableColumn<DeliveryRecipient>[] = [
      { key: 'name', label: ix('deliveryRecipients'), render: (u) => html`<span class="t1">${u.name}</span>${u.roles.length ? sub(u.roles.join(' · ')) : nothing}` },
      {
        key: 'mail', label: ix('colOwnMail'),
        render: (u) => {
          const picked = this.dv('email_users').includes(u.id);
          return html`<sw-checkbox data-delivery-mail-user=${u.id} .checked=${picked} ?disabled=${u.email_reach !== 'ok' && !picked} label=${ix('chEmailOf', { name: u.name })} labelHidden
              @change=${() => this.setDel({ email_users: this.toggleIn(this.dv('email_users'), u.id) })}></sw-checkbox>
            ${u.email_reach === 'ok' ? html`<span class="num mut">${u.email_hint}</span>` : html`<span class="mut">${ix(`mailReach_${u.email_reach}` as IxKey)}</span>`}`;
        },
      },
      {
        key: 'wa', label: ix('chWhatsapp'),
        render: (u) => {
          const picked = this.dv('users').includes(u.id);
          return html`<sw-checkbox data-delivery-user=${u.id} .checked=${picked} ?disabled=${u.reach === 'no_permission' && !picked} label=${ix('chWhatsappOf', { name: u.name })} labelHidden
              @change=${(e: Event) => this.setDel({ users: checkedOf(e) ? [...new Set([...this.dv('users'), u.id])] : this.dv('users').filter((x) => x !== u.id) })}></sw-checkbox>
            ${u.reach === 'ok' ? nothing : html`<span class="mut">${ix(`reach_${u.reach}` as IxKey)}</span>`}`;
        },
      },
    ];
    return html`<sw-table bare static-rows data-delivery-recipients .columns=${cols as unknown as TableColumn[]} .rows=${shown as unknown as Record<string, unknown>[]}
        .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-recipient': String(r.id) })}></sw-table>
      ${people.length > LIMIT || others ? html`<div class="pad people-foot">
        ${people.length > LIMIT ? html`<button class="btn" data-delivery-all-people aria-expanded=${this.delAllPeople ? 'true' : 'false'} @click=${() => (this.delAllPeople = !this.delAllPeople)}>
          ${this.delAllPeople ? ix('showFewer') : ix('showAllPeople', { n: people.length })}</button>` : nothing}
        ${others ? html`<span class="muted" data-delivery-ineligible>${ix('peopleNoPermission', { n: others })}</span>` : nothing}</div>` : nothing}`;
  }

  private testRow(d: DeliveryAnswer) {
    const targets = [...(d.me_email ? [{ key: 'me', label: ix('testToMe', { a: d.me_email }) }] : []), ...d.addresses.map((a) => ({ key: a.key, label: a.hint }))];
    const to = targets.some((t) => t.key === this.testTo) ? this.testTo : targets[0]?.key ?? '';
    const r = this.testResult;
    const last = d.last_test;
    let line: unknown = nothing;
    if (r && 'error' in r) line = html`<span class="ferr" role="alert" data-test-result="error">${ix(`testErr_${r.error}` as IxKey)}</span>`;
    else if (r) line = html`<span class=${r.status === 'sent' ? 'state s-ok' : 'state s-bad'} data-test-result=${r.status}>${r.status === 'sent' ? ix(r.attached ? 'testSentPdf' : 'testSentText', { a: r.to }) : ix('testFailed', { why: this.reasonText(r.reason) })}</span>`;
    else if (last?.at) line = html`<span class="muted" data-test-last>${ix('testLast', { t: fmtWhen(last.at), by: last.by ?? '-', outcome: last.status === 'sent' ? ix('stSent') : ix('stFailed') })}</span>`;
    return html`<div class="pad test-row" data-delivery-test>
      <div class="test-ctl"><label class="test-to">${ix('testTitle')}<select class="inp" data-test-to ?disabled=${!targets.length} @change=${(e: Event) => (this.testTo = (e.target as HTMLSelectElement).value)}>
        ${targets.map((t) => html`<option value=${t.key} ?selected=${t.key === to}>${t.label}</option>`)}</select></label>
      <button class="btn" data-test-send ?disabled=${!targets.length || !d.email_ready || this.testBusy} aria-busy=${this.testBusy ? 'true' : 'false'}
        @click=${() => { this.testTo = to; void this.sendTest(); }}><sw-icon name="mail" size="16"></sw-icon>${this.testBusy ? ix('testSending') : ix('testSend')}</button></div>
      <div class="test-out" aria-live="polite">${!d.email_ready ? html`<span class="muted">${ix('problem_email_not_configured')}</span>` : !targets.length ? html`<span class="muted">${ix('testNoTarget')}</span>` : line}</div>
    </div>`;
  }

  private reasonText(reason: string | null): string {
    return reasonWords(reason);
  }

  private logTable(d: DeliveryAnswer) {
    if (!d.log.length) return html`<div class="pad muted" data-delivery-log-empty>${ix('logEmpty')}</div>`;
    const rows = this.delAllLog ? d.log : d.log.slice(0, 6);
    const more = d.log.length > 6;
    const retries = retryMonths(d);
    const unknowns = unknownMonths(d);
    const cols: TableColumn<DeliveryLogRow>[] = [
      { key: 'month', label: ix('month'), render: (r) => html`<span class="num">${monthLabel(r.month)}</span>` },
      { key: 'who', label: ix('deliveryRecipients'), render: (r) => html`${r.recipient ?? ix('logGoneAddress')}${r.document === 'viewing' ? html`<span class="t2" data-log-document="viewing">${ix('viewingTitle')}</span>` : nothing}` },
      { key: 'channel', label: ix('deliveryChannels'), hideBelow: 'tablet', render: (r) => ix(r.channel === 'email' ? 'chEmail' : 'chWhatsapp') },
      {
        key: 'status', label: ix('colStatus'),
        render: (r) => {
          const v = logRowView(r); // review 10: `claimed` = being sent; review 7: sent late
          return html`<span class="chip" data-tone=${v.tone} data-status=${v.status}>${v.label}</span>${v.detail
            ? html`<span class="t2" data-late=${r.late && r.status === 'sent' ? 'true' : nothing}>${v.detail}</span>` : nothing}`;
        },
      },
      { key: 'at', label: ix('colWhen'), kind: 'num', hideBelow: 'tablet', render: (r) => (r.at ? fmtWhen(r.at) : '-') },
    ];
    return html`<sw-table bare static-rows data-delivery-log .columns=${cols as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]}
        .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-log-row': String(r.id) })}></sw-table>
      ${more || retries.length || unknowns.length ? html`<div class="pad log-foot">
        ${more ? html`<button class="btn" data-delivery-all-log aria-expanded=${this.delAllLog ? 'true' : 'false'} @click=${() => (this.delAllLog = !this.delAllLog)}>${this.delAllLog ? ix('showFewer') : ix('logShowAll', { n: d.log.length })}</button>` : nothing}
        ${retries.map((m) => html`<button class="btn" data-log-retry=${m} ?disabled=${this.retryBusy} @click=${() => void this.retryMonth(m, false)}><sw-icon name="refresh" size="16"></sw-icon>${ix('logRetry', { month: monthLabel(m) })}</button>`)}
        ${unknowns.map((u) => html`<button class="btn" data-log-retry-unknown=${u.month} ?disabled=${this.retryBusy} @click=${() => void this.retryMonth(u.month, true, u.n)}>${ix('logRetryUnknown', { n: u.n })}</button>`)}
      </div>` : nothing}`;
  }

  private deliveryCard() {
    const d = this.del;
    const form = this.delForm;
    if (!d || !form) return nothing;
    const dirty = form.changed.length > 0 || form.both.length > 0;
    const on = d.config.enabled;
    const last = d.last
      ? ix('deliveryLast', { month: d.last.month, sent: d.last.counts.sent ?? 0 }) + (d.last.unknown ? ix('deliveryUnknown', { n: d.last.unknown }) : '') // CU3-09
      : ix('deliveryLastNone');
    const attach = this.dv('attach_pdf');
    const cert = this.dv('attach_certificate');
    // re-review M3: the certificate goes only with the PDF; only a reader of the building report may turn it on (off is always allowed)
    const certLocked = !attach || (!cert && !d.can_certificate);
    const certWhy = !attach ? ix('deliveryCertificateNeedsPdf') : !cert && !d.can_certificate ? ix('deliveryCertificateNeedsReport') : '';
    return html`<div class="card" data-delivery><div class="ch-h"><h2>${ix('deliveryTitle')}</h2>
        <span class="sw" style="padding:0"><span class="muted" data-delivery-state>${on ? ix('deliveryOn', { day: d.config.dom, time: d.config.at }) : ix('deliveryOff')}</span>
          <sw-toggle controlled data-delivery-switch .checked=${on} ?disabled=${!d.can_enable || this.delBusy || dirty || (!on && d.problems.length > 0)} label=${ix('deliveryEnable')} labelHidden
            @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveDelivery(e.detail.checked)}></sw-toggle></span></div>
      ${form.theirs.length || form.both.length || this.delStale ? html`<div class="pad">${this.deliveryMeanwhile(d)}</div>` : nothing}
      <div class="pad muted" data-delivery-what>${ix(attach ? 'deliveryMonthlyPdf' : 'deliveryMonthly')}${on && d.next_send ? html` <span class="num" data-delivery-next>${ix('deliveryNext', { t: fmtWhen(d.next_send) })}</span>` : nothing}</div>
      ${this.delNote ? html`<div class="banner ${this.delNote.tone}" data-delivery-note role=${this.delNote.tone === 'bad' ? 'alert' : 'status'} style="margin:0 14px 10px">${this.delNote.text}${this.delNote.tone === 'bad' && this.delBad.length ? ` ${this.delBad.map((p) => this.problemText(p)).join(' · ')}` : ''}</div>` : nothing}
      ${!on && d.problems.length ? html`<div class="pad ferr" data-delivery-problems>${ix('deliverySetupMissing')} ${d.problems.map((p) => this.problemText(p)).join(' · ')}</div>` : nothing}
      ${!d.can_enable && !on ? html`<div class="pad muted">${ix('deliveryNeedsAdmin')}</div>` : nothing}
      <div class="fields">
        <label>${ix('deliveryDom')}<select class="inp" data-delivery-dom @change=${(e: Event) => this.setDel({ dom: Number((e.target as HTMLSelectElement).value) })}>
          ${Array.from({ length: 28 }, (_, i) => i + 1).map((n) => html`<option value=${n} ?selected=${n === this.dv('dom')}>${n}</option>`)}</select></label>
        <label>${ix('deliveryAt')}<input class="inp" type="time" lang=${dateInputLang()} data-delivery-at .value=${this.dv('at')} @input=${(e: Event) => this.setDel({ at: (e.target as HTMLInputElement).value })} /></label>
        <label>${ix('deliveryLang')}<select class="inp" data-delivery-lang @change=${(e: Event) => this.setDel({ lang: (e.target as HTMLSelectElement).value as 'he' | 'en' | 'recipient' })}>
          <option value="he" ?selected=${this.dv('lang') === 'he'}>${HEBREW}</option><option value="en" ?selected=${this.dv('lang') === 'en'}>English</option>
          <option value="recipient" ?selected=${this.dv('lang') === 'recipient'}>${ix('deliveryLangRecipient')}</option></select></label>
      </div>
      <div class="sw opt"><span>${ix('deliveryAttach')}</span>
        <sw-toggle data-delivery-attach .checked=${attach} label=${ix('deliveryAttach')} labelHidden @change=${(e: Event) => this.setDel({ attach_pdf: toggled(e) })}></sw-toggle></div>
      ${d.certificate_available ? html`<div class="sw opt" data-delivery-certificate-row><span class="sub"><span>${ix('deliveryCertificate')}</span>
          <span class="muted" data-delivery-certificate-note>${ix('deliveryCertificateNote')}${certWhy ? html` <span data-delivery-certificate-why>${certWhy}</span>` : nothing}</span></span>
        <sw-toggle data-delivery-certificate .checked=${cert} ?disabled=${certLocked} label=${ix('deliveryCertificate')} labelHidden
          @change=${(e: Event) => this.setDel({ attach_certificate: toggled(e) })}></sw-toggle></div>` : nothing}
      <div class="pad opts checks">
        <label><input type="checkbox" data-delivery-email .checked=${this.dv('email')} @change=${(e: Event) => this.setDel({ email: (e.target as HTMLInputElement).checked })} />${ix('deliveryNotifyAddresses')}
          <span class="muted num">${d.addresses.length ? d.addresses.map((a) => a.hint).join(' · ') : ix('deliveryNoAddresses')}</span></label>
      </div>
      ${this.recipientsTable(d)}
      ${this.testRow(d)}
      ${this.viewingPart(d, dirty)}
      <div class="ch-h sub"><h3>${ix('logTitle')}</h3></div>
      ${this.logTable(d)}
      <div class="pad set-foot"><span class="muted" data-delivery-last>${last}</span>
        <button class="btn pri" data-delivery-save ?disabled=${!form.ready || this.delBusy} @click=${() => void this.saveDelivery()}>${ix('deliverySave')}</button></div></div>`;
  }

  render() {
    if (this.phase === 'loading') {
      return html`<div class="head lead-head"><div class="skel" style="block-size:30px;inline-size:min(260px, 70%)"></div></div>
        <div class="set" aria-busy="true" data-state="loading">${[96, 150, 220].map((h) => html`<div class="card"><div class="rs"><div class="skel" style="block-size:14px;inline-size:min(160px, 60%);margin-block-end:12px"></div><div class="skel" style="block-size:${h}px"></div></div></div>`)}</div>`;
    }
    if (this.phase === 'forbidden') return html`<sw-state-panel state="forbidden" data-state="forbidden"></sw-state-panel>`;
    if (this.phase === 'error' || !this.ans || !this.form) return html`<div class="card"><div class="blank" data-state="error"><sw-icon class="bad" name="warning"></sw-icon><b>${ix('errorTitle')}</b><span class="muted">${ix('errorBody')}</span><button class="btn pri" data-retry @click=${() => void this.load()}>${ix('retry')}</button></div></div>`;
    return html`<div class="head lead-head"><h1>${ix('setTitle')}</h1><button class="btn pri" data-save ?disabled=${this.busy || !!this.edit?.both.length} aria-busy=${this.busy ? 'true' : 'false'} @click=${() => void this.save()}><sw-icon name="check" size="16"></sw-icon>${ix('save')}</button></div>
      ${this.note ? html`<div class="banner ${this.note.tone}" data-note role=${this.note.tone === 'bad' ? 'alert' : 'status'} style="margin-block-end:14px">${this.note.text}</div>` : nothing}
      ${this.edit ? this.meanwhile(this.edit) : nothing}
      <div class="set">${this.switchesCard()}${this.pairsCard()}${this.thresholds()}${this.sectionsCard()}${this.deliveryCard()}
        <div class="card"><div class="ch-h"><h2>${ix('protectedTitle')}</h2><a class="btn" href="#/system?tab=devices">${ix('protectedOpen')}</a></div></div></div>
      ${this.pairDialog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'insights-settings': InsightsSettings;
  }
}

export { BOUNDS };
