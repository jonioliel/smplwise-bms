import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-pager';
import '../components/sw-field';
import '../components/sw-dropdown';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/sw-icon';
import './payments-picture';
import type { DropdownItem } from '../components/sw-dropdown';
import { confirmDialog } from '../components/confirm-dialog';
import { ApiError, describeError } from '../api/client';
import { dateInputLang } from '../api/day-format';
import { commandId } from '../api/request-id';
import { LongListsController, perPageFor } from '../api/long-lists';
import { tenantsStructure } from '../api/tenants';
import { unitTypes, type TenantUnitType } from '../api/tenants-unit-types';
import type { TenantsStructure } from '../api/generated/wire-tenants';
import type { TenantCharge, TenantChargeDetail, TenantChargeList, TenantChargePreview, TenantChargeUnit } from '../api/generated/wire-tenants-payments';
import * as api from './payments-api';
import {
  areaText, chargeBody, CURRENCIES, dayOf, emptyForm, instantOf, isoDay, KINDS, kpisOf, markBody, marksFor, MEANS, moneyText, notesOf, pagesOf, periodText, REFERENCE_MAX,
  refusalOf, SPLITS, splitLabelOf, STATES, validateCharge, type ChargeField, type ChargeForm, type FormError, type MarkAction, type Means, type Refusal, type Shown,
} from './payments-logic';
import { behavesText, kindWord, meansText, problemText, recurrenceText, SPLIT_WORDS, splitText, STATE_SWATCH, stateTag, stateText } from './payments-words';
import { FitRows, isHere, pageWith, rowsIn } from './fit-rows';
import { residentsCss } from './residents-styles';
import { tr } from '../i18n/msg/tenants-payments';
import { docLang } from '../i18n/core';
import { unitName } from '../i18n/unit-name';

type Step = 'building' | 'unit';

const LIST_PER_PAGE = 6;
const ATTENTION_PER_PAGE = 5;
const PREVIEW_PER_PAGE = 8; // TENANTS-PAY-BY-SIZE-2730: the preview of a new demand is paged, never a long list

/**
 * TENANTS-PAY-2690 `<tenants-payments>`: the "תשלומים" tab of Tenant Relations (design docs/changes/CR-TENANTS-2690.md sections 8.1
 * and 13 "Payments"; the look of the residents screen it sits beside). Three columns that never scroll:
 *
 *  - the demands of the building (one-off or monthly), paged, with each one's newest period and how much of it is paid;
 *  - the building picture by payment state for the chosen demand and period - paid / reported / unpaid / late / exempt, a unit outside
 *    the demand faint - with the counts and the period chooser of a monthly demand;
 *  - the unit: its row (state, due date, the last report, the treasurer's means and reference) and, for a holder of
 *    `tenants.payments.manage`, approve (a means and a reference), exempt, back to unpaid; with no unit picked, the rows that wait for
 *    approval and the late ones.
 *
 * What a caller may see and do comes from the server (the building's `can_manage`, the detail's `can_manage` and `mode`). There is no
 * card, bank or standing-order field: the payment itself happens outside the system. The export downloads the period's rows in the
 * screen's order and words. Below 1100 px the demands list becomes a picker in the bar; below 900 px one column at a time.
 *
 * TENANTS-PAY-BY-SIZE-2730: the new-demand form picks how each unit's amount is set - the same amount for everyone, an amount per unit
 * kind, or a rate per square metre with the unit's area (set in the building structure), rounded to a whole currency unit - and a
 * preview lists every unit with its amount (paged) before the demand is opened; a unit that cannot be priced is named and stops it.
 * Each unit's row shows its own amount (and the area it was priced by).
 *
 * PAYMENT-ASK-ONCE-2820: an open form has one id for as long as it is open, so a demand whose answer was lost is opened once however often
 * it is sent; the preview says when the building has a demand with the same title, prices and due date.
 */
@customElement('tenants-payments')
export class TenantsPayments extends LitElement {
  @state() private list: TenantChargeList | null = null;
  @state() private off = false;
  @state() private loadError = '';
  @state() private buildingId = '';
  @state() private filter: 'open' | 'closed' | 'all' = 'open';
  @state() private listFirst = 0; // RESULTS-FIT-2830: the first demand of the page the person went to
  @state() private chargeId = '';
  @state() private detail: TenantChargeDetail | null = null;
  @state() private detailError = '';
  @state() private unitId = '';
  @state() private attentionPage = 1;
  @state() private step: Step = 'building';
  @state() private means: Means | '' = '';
  @state() private reference = '';
  @state() private markError = '';
  @state() private markFields: string[] = [];
  @state() private busy = false;
  @state() private notice = '';
  @state() private newOpen = false;
  @state() private form: ChargeForm = emptyForm(isoDay());
  @state() private formErrors: Partial<Record<ChargeField, FormError>> = {};
  @state() private formRefusal: Refusal | null = null;
  @state() private formMessage = '';
  @state() private structure: TenantsStructure | null = null;
  @state() private types: TenantUnitType[] = []; // UNIT-TYPES-2780: what the units are called, for the choice by kind
  @state() private newStep: 'form' | 'preview' = 'form';
  @state() private preview: TenantChargePreview | null = null;
  @state() private previewPage = 1;
  private requestId = '';
  private lists = new LongListsController(this, () => {
    this.listFirst = 0;
    this.attentionPage = 1;
    void this.loadList();
  });
  /** RESULTS-FIT-2830: a page of the demands, and of what waits, is what its panel holds. */
  private chargesFit = new FitRows(this, {
    cap: () => LIST_PER_PAGE,
    min: 1,
    key: () => `${this.buildingId}|${this.filter}`,
    ...rowsIn(this, '[data-charges]', '.list', () => this.lists.paged),
    changed: () => {
      if (this.listDone !== this.seq.list || !isHere(this.list, this.list?.charges.length ?? 0, this.listFirst, this.chargesFit.rows)) void this.loadList();
    },
  });
  private attentionFit = new FitRows(this, {
    cap: () => ATTENTION_PER_PAGE,
    min: 1,
    key: () => this.chargeId,
    ...rowsIn(this, '[data-payments-unit=""]', '.rows', () => this.lists.paged),
  });
  private noticeTimer = 0;
  private seq = { list: 0, detail: 0 };
  private listDone = 0; // the last read of the demands that came back
  /** The person left the demand that is open (another page, or it was closed): the next list opens its first one. Any other read keeps it, with the
   * unit and what was typed, even when it is not on the page: a mark must never land on a demand that nobody chose. */
  private repick = false;

  private get listPage(): number {
    return pageWith(this.listFirst, this.chargesFit.rows);
  }

  static styles = [residentsCss, css`
    :host { flex: 1 1 0; contain: size; }
    .cols { grid-template-columns: calc(var(--sw-tree-w) * 1.15) minmax(0, 1.25fr) minmax(0, 1fr); }
    /* RELEASE-2690-TRAIN: a demand's title is free text - it gives way with an ellipsis (its whole text is its title), and the period
       picker keeps its width; residents-styles.ts keeps the residents' short headings unshrinkable, which let a long title push the
       picker out of the panel */
    .panel > h2 .t { flex: 0 1 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    .panel > h2 sw-dropdown, .panel > h2 .tag { flex: none; }
    .charge-picker { display: none; }
    .well .amt { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-sm); }
    .bar-meter { block-size: var(--sw-s-1); border-radius: var(--sw-r-pill); background: var(--sw-surface-3); overflow: hidden; margin-block-start: var(--sw-s-1); }
    .bar-meter i { display: block; block-size: 100%; background: var(--sw-success); inline-size: var(--p, 0%); }
    .legend i.ex { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); outline-offset: calc(var(--sw-focus-w) * -1); }
    .facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: var(--sw-s-1h) var(--sw-s-3); font-size: var(--sw-fs-sm); margin: 0; flex: none; }
    .facts dt { color: var(--sw-text-2); }
    .facts dd { margin: 0; color: var(--sw-heading); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* Q14: the note on the report's line - its separator is drawn, so the element's text is the note alone */
    .note-inline::before { content: ' · '; }
    .note-inline[data-with-row] { display: none; }
    .act { display: flex; flex-direction: column; gap: var(--sw-s-2); flex: none; padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .act .row { flex-wrap: wrap; }
    .act input { min-inline-size: 0; }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .hint { color: var(--sw-text-2); font-size: var(--sw-fs-sm); flex: none; margin: 0; } /* a <p>: no default margins (the panel's gap spaces it) */
    /* the building's payment mode closes the unit card at the bottom of the panel (it was a spacer element: one more gap) */
    .mode-note { margin-block-start: auto; }
    .notice { flex: none; padding: var(--sw-s-1h) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-success-soft); color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .chips { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); max-block-size: calc(var(--sw-ctl-h-sm) * 4 + var(--sw-s-1h) * 3); overflow-y: auto; }
    .fgrid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--sw-s-3); }
    .fgrid .full { grid-column: 1 / -1; }
    /* TENANTS-EN-LAYOUT-PHONE-2750: a key of the form's segmented controls is never narrower than its label (on the English phone the
       split control cut "The same amount for all" and the audience control "The whole building"): the keys share the track equally
       while every label fits, and a key that does not fit moves to the track's next line (the control's own wrapped look). */
    .fgrid sw-segmented::part(key) { min-inline-size: max-content; }
    .rows { display: flex; flex-direction: column; gap: var(--sw-s-1h); flex: 1; min-block-size: 0; }
    /* TENANTS-PAY-BY-SIZE-2730: the amount of each kind, and the preview of a new demand (paged rows: the list never scrolls) */
    .kgrid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--sw-s-2); } /* TENANTS-UNIT-KIND-PARKING-2740: six kinds */
    .kgrid input { min-inline-size: 0; }
    .pv { display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .same { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .same sw-icon { color: var(--sw-warning-text); flex: none; margin-block-start: var(--sw-s-1); }
    .pv-sum { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .pv-list { display: flex; flex-direction: column; gap: var(--sw-s-1); overflow: hidden; }
    .pv-row { display: grid; grid-template-columns: minmax(0, 1fr) max-content; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1h) var(--sw-s-3);
      border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); min-block-size: var(--sw-ctl-h-sm); }
    .pv-row .tx { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pv-row small { color: var(--sw-text-2); }
    .pv-row b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .pv-row[data-problem] { background: var(--sw-danger-soft); }
    .pv-row[data-problem] b { color: var(--sw-danger-text); }
    sw-state-panel { flex: 1; min-block-size: 0; }
    @media (max-width: 1099px) {
      .cols { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
      /* RELEASE-2690-TRAIN (no scrolling in a control screen): on a tablet or a phone a unit card with the treasurer's decision keeps its
         room for the decision - the building's mode is said in the list of rows that wait (data-mode), and stays on a view-only card */
      .mode-note[data-with-marks] { display: none; }
      .cols > .charges { display: none; }
      .charge-picker { display: block; flex: 1 1 calc(var(--sw-tree-w) * 1.2); min-inline-size: 0; max-inline-size: calc(var(--sw-tree-w) * 1.6); }
      /* TENANTS-ANSWERS-B-2690 Q14: on a tablet the treasurer's decision fills the unit card - the resident's note joins the report's line
         (undone below 900 px; RELEASE-2690-TRAIN: in the existing breakpoints, no new px value - the design-debt ratchet) */
      .facts [data-note-row] { display: none; }
      .note-inline[data-with-row] { display: inline; }
    }
    @media (max-width: 899px) {
      .facts [data-note-row] { display: revert; }
      .note-inline[data-with-row] { display: none; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .fgrid { grid-template-columns: minmax(0, 1fr); }
      .kgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .charge-picker { flex-basis: 100%; max-inline-size: none; order: 5; }
    }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    void this.loadList();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearTimeout(this.noticeTimer);
  }

  /** The page language for money, periods and the export (not `lang`: that is the element's own attribute property). */
  private textLang(): 'he' | 'en' {
    return docLang(['en']);
  }

  private money(c: Pick<TenantCharge, 'currency'>, minor: number): string {
    return moneyText(minor, c.currency, this.textLang());
  }

  private say(text: string) {
    this.notice = text;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (this.notice = ''), 6000);
  }

  // ---------------------------------------------------------------------------------------------- loading

  private async loadList() {
    const n = ++this.seq.list;
    this.loadError = '';
    const per = perPageFor(this.lists.paged, this.chargesFit.rows, 100);
    try {
      let l = await api.chargesOf({ building_id: this.buildingId || undefined, state: this.filter, offset: this.lists.paged ? (this.listPage - 1) * per : 0, limit: Math.min(per, 100) });
      if (n !== this.seq.list) return;
      if (!this.buildingId && l.buildings.length) {
        this.buildingId = l.buildings[0].id;
        if (l.buildings.length > 1) l = await api.chargesOf({ building_id: this.buildingId, state: this.filter, offset: 0, limit: Math.min(per, 100) });
        if (n !== this.seq.list) return;
      }
      if (!l.charges.length && l.total && this.listFirst) { // the last page lost its last demand: the one before it
        this.listFirst = (pagesOf(l.total, per) - 1) * per;
        return void this.loadList();
      }
      this.off = false;
      this.list = l;
      this.listDone = n;
      const keep = !!this.chargeId && (!this.repick || l.charges.some((c) => c.id === this.chargeId));
      this.repick = false;
      if (!keep) await this.pickCharge(l.charges[0]?.id ?? '');
    } catch (e) {
      if (n !== this.seq.list) return;
      this.listDone = n;
      if (e instanceof ApiError && e.status === 404) {
        if (this.buildingId) {
          this.buildingId = '';
          this.chargeId = '';
          void this.loadList();
          return;
        }
        this.off = true;
      } else this.loadError = describeError(e);
    }
  }

  private async pickCharge(id: string, period?: string) {
    const n = ++this.seq.detail;
    if (id !== this.chargeId) {
      this.repick = false;
      this.unitId = '';
      this.attentionPage = 1;
      this.resetMark();
    }
    this.chargeId = id;
    this.detailError = '';
    if (!id) {
      this.detail = null;
      return;
    }
    if (!period) this.detail = null;
    try {
      const d = await api.chargeOf(id, period);
      if (n !== this.seq.detail) return;
      this.detail = d;
      if (this.unitId && !d.rows.some((r) => r.unit_id === this.unitId)) this.unitId = '';
    } catch (e) {
      if (n === this.seq.detail) this.detailError = describeError(e);
    }
  }

  private async refresh() {
    await Promise.all([this.loadList(), this.chargeId ? this.pickCharge(this.chargeId, this.detail?.period) : Promise.resolve()]);
  }

  private pickBuilding(id: string) {
    this.buildingId = id;
    this.listFirst = 0;
    this.chargeId = '';
    this.detail = null;
    void this.loadList();
  }

  private pickUnit(unitId: string) {
    if (unitId !== this.unitId) this.resetMark();
    this.unitId = unitId;
    this.step = 'unit';
  }

  private resetMark() {
    this.means = '';
    this.reference = '';
    this.markError = '';
    this.markFields = [];
  }

  // ---------------------------------------------------------------------------------------------- writes

  private async mark(row: TenantChargeUnit, action: MarkAction) {
    const d = this.detail;
    if (!d || this.busy) return;
    this.markError = '';
    this.markFields = [];
    if (action === 'paid') {
      const missing = [...(this.means ? [] : ['means']), ...(this.reference.trim() ? [] : ['reference'])];
      if (missing.length) {
        this.markFields = missing;
        this.markError = tr('אישור תשלום צריך אמצעי תשלום ואסמכתה.');
        return;
      }
    }
    this.busy = true;
    try {
      await api.markUnit(d.charge.id, row.unit_id, markBody(row, action, this.means, this.reference));
      const unit = unitName(row);
      this.say(action === 'paid' ? tr('התשלום של {unit} סומן כשולם.', { unit }) : action === 'exempt' ? tr('התשלום של {unit} סומן כפטור.', { unit }) : tr('התשלום של {unit} חזר ל"לא שולם".', { unit }));
      this.resetMark();
      await this.refresh();
    } catch (e) {
      const r = e instanceof ApiError ? refusalOf(e.status, e.body.code, e.body.details as Record<string, unknown> | undefined) : null;
      this.markFields = r?.fields ?? [];
      this.markError = r?.key === 'charge_moved' ? tr('השורה השתנתה בינתיים. הנתונים נטענו מחדש - נסו שוב.')
        : r?.key === 'means_reference' ? tr('אישור תשלום צריך אמצעי תשלום ואסמכתה.')
        : r?.key === 'card_like' ? tr('האסמכתה נראית כמו מספר כרטיס או חשבון. כתבו מספר קבלה או אסמכתה קצרה.')
        : r?.key === 'forbidden' ? tr('אין לכם הרשאה לסמן תשלומים בבניין הזה.')
        : describeError(e);
      if (r?.key === 'charge_moved') void this.refresh();
    } finally {
      this.busy = false;
    }
  }

  private async closeDemand() {
    const c = this.detail?.charge;
    if (!c) return;
    const ok = await confirmDialog({
      heading: tr('סגירת דרישת התשלום'),
      body: tr('"{title}" תיסגר: היא תרד מהעמוד של הדיירים ולא ייפתחו לה תקופות חדשות. השורות נשמרות לרישום.', { title: c.title }),
      confirmLabel: tr('סגירה'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.closeCharge(c.id, c.revision);
      this.say(tr('הדרישה "{title}" נסגרה.', { title: c.title }));
      this.repick = this.filter === 'open'; // it left this list
      await this.refresh();
    } catch (e) {
      const r = e instanceof ApiError ? refusalOf(e.status, e.body.code, e.body.details as Record<string, unknown> | undefined) : null;
      this.detailError = r?.key === 'charge_moved' || r?.key === 'charge_closed' ? tr('הדרישה השתנתה בינתיים. הנתונים נטענו מחדש.') : describeError(e);
      void this.refresh();
    }
  }

  private async deleteDemand() {
    const c = this.detail?.charge;
    if (!c || !this.detail?.can_delete) return;
    const ok = await confirmDialog({
      heading: tr('מחיקת דרישת התשלום'),
      body: tr('"{title}" תימחק עם כל השורות שלה. אף אחד עוד לא שילם, לא דיווח ולא קיבל פטור. לא ניתן לבטל את המחיקה.', { title: c.title }),
      confirmLabel: tr('מחיקה'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteCharge(c.id, c.revision);
      this.say(tr('הדרישה "{title}" נמחקה.', { title: c.title }));
      this.chargeId = '';
      this.detail = null;
      await this.loadList();
    } catch (e) {
      const r = e instanceof ApiError ? refusalOf(e.status, e.body.code, e.body.details as Record<string, unknown> | undefined) : null;
      this.detailError = r?.key === 'has_payments' ? tr('לדרישה יש כבר תשלום, פטור או דיווח, ולכן אפשר רק לסגור אותה.')
        : r?.key === 'charge_moved' ? tr('הדרישה השתנתה בינתיים. הנתונים נטענו מחדש.') : describeError(e);
      void this.refresh();
    }
  }

  private async exportPeriod() {
    const d = this.detail;
    if (!d) return;
    try {
      await api.exportCharge(d.charge.id, d.period, this.textLang());
    } catch (e) {
      this.detailError = describeError(e);
    }
  }

  private async openNew() {
    this.form = emptyForm(isoDay());
    this.requestId = commandId();
    this.formErrors = {};
    this.formRefusal = null;
    this.formMessage = '';
    this.newStep = 'form';
    this.preview = null;
    this.newOpen = true;
    if (this.structure?.building_id !== this.buildingId) {
      this.structure = null;
      try {
        const [structure, types] = await Promise.all([tenantsStructure(this.buildingId), unitTypes()]);
        this.types = types.types;
        this.structure = structure;
      } catch (e) {
        this.formMessage = describeError(e);
      }
    }
  }

  private setForm(patch: Partial<ChargeForm>) {
    this.form = { ...this.form, ...patch };
    const touched = Object.keys(patch).map((k) => (k === 'amount' ? 'amount_minor' : k === 'kindAmounts' ? 'kind_amounts' : k === 'rate' ? 'area_rate_minor'
      : k === 'scope' || k === 'floors' || k === 'units' || k === 'kinds' ? 'audience' : k));
    if (touched.some((k) => k in this.formErrors)) {
      const next = { ...this.formErrors };
      for (const k of touched) delete next[k as ChargeField];
      this.formErrors = next;
    }
  }

  private newBody(): Record<string, unknown> {
    return { client_request_id: this.requestId, ...chargeBody(this.buildingId, this.form) };
  }

  /** The form's refusal in the screen's words (the preview and the demand answer the same checks); answers the refusal. */
  private formRefused(e: unknown): Refusal | null {
    const r = e instanceof ApiError ? refusalOf(e.status, e.body.code, e.body.details as Record<string, unknown> | undefined) : null;
    this.formRefusal = r;
    this.formMessage = r?.key === 'card_like' ? tr('הטקסט נראה כמו מספר כרטיס או חשבון. אין לרשום כאן פרטי תשלום.')
      : r?.key === 'date_window' ? tr('תאריך התשלום רחוק מדי. בדרישה חודשית: עד חודש אחורה ועד שנה קדימה; בדרישה חד-פעמית: עד שנה לכל כיוון.')
      : r?.key === 'link' ? tr('הקישור לא תקין. כתבו כתובת https מלאה של אתר התשלום, בלי שם משתמש לפני הכתובת.')
      : r?.key === 'already_opened' ? tr('הדרישה כבר נפתחה בניסיון הקודם, עם הפרטים שנשלחו אז. היא נמצאת ברשימה. לדרישה נוספת יש לפתוח טופס חדש.')
      : r?.key === 'same_now' ? tr('בינתיים נפתחה דרישה זהה. כדי לפתוח עוד אחת בכל זאת, לחצו שוב.')
      : r?.key === 'split_units' ? tr('יש יחידות שאי אפשר לחשב להן סכום. הן מסומנות בתצוגה המקדימה.')
      : describeError(e);
    return r;
  }

  /** TENANTS-PAY-BY-SIZE-2730: the form's own check, then the server's preview of every unit's amount (nothing is written yet). */
  private async previewNew() {
    const errors = validateCharge(this.form, isoDay());
    this.formErrors = errors;
    this.formRefusal = null;
    this.formMessage = '';
    if (Object.keys(errors).length || this.busy) return;
    this.busy = true;
    try {
      this.preview = await api.previewCharge(this.newBody());
      this.previewPage = 1;
      this.newStep = 'preview';
    } catch (e) {
      this.formRefused(e);
    } finally {
      this.busy = false;
    }
  }

  private async saveNew() {
    const errors = validateCharge(this.form, isoDay());
    this.formErrors = errors;
    this.formRefusal = null;
    this.formMessage = '';
    if (Object.keys(errors).length) {
      this.newStep = 'form';
      return;
    }
    if (this.busy || !this.preview || this.preview.problems > 0) return;
    this.busy = true;
    try {
      const r = await api.createCharge({ ...this.newBody(), same_seen: this.preview.same.map((x) => x.id) });
      this.newOpen = false;
      this.say(tr('הדרישה "{title}" נפתחה ל-{n} יחידות.', { title: r.charge.title, n: r.charge.counts.total }));
      this.filter = this.filter === 'closed' ? 'open' : this.filter;
      this.listFirst = 0;
      await this.loadList();
      await this.pickCharge(r.charge.id);
    } catch (e) {
      // the building changed since the preview (an area, a unit): show the fresh preview; any other refusal belongs to the form
      const r = this.formRefused(e);
      if (r?.key === 'already_opened') void this.loadList();
      if (r?.key === 'split_units' || r?.key === 'same_now') void api.previewCharge(this.newBody()).then((p) => { this.preview = p; this.previewPage = 1; }, () => undefined);
      else this.newStep = 'form';
    } finally {
      this.busy = false;
    }
  }

  // ---------------------------------------------------------------------------------------------- render: the parts

  private kpis() {
    const d = this.detail;
    if (!d) return nothing;
    const k = kpisOf(d.counts);
    const color: Record<Shown, string> = { late: 'var(--sw-danger)', unpaid: 'var(--sw-text-3)', reported: 'var(--sw-accent)', paid: 'var(--sw-success)', exempt: 'var(--sw-unknown)' };
    return html`<div class="kpis" role="group" aria-label=${tr('מצב הגבייה')}>
      ${STATES.map((s) => html`<div class="kpi" data-kpi=${s} style="--c:${color[s]}"><span class="dot"></span><div><b class="num">${k.counts[s]}</b><span class="l">${stateText(s)}</span></div></div>`)}
      <div class="kpi" data-kpi="collected" style="--c:var(--sw-success)"><span class="dot"></span><div><b class="num">${k.collectedPct}%</b>
        <span class="l" title=${tr('{c} מתוך {e}', { c: this.money(d.charge, k.collected), e: this.money(d.charge, k.expected) })}>${tr('{c} מתוך {e}', { c: this.money(d.charge, k.collected), e: this.money(d.charge, k.expected) })}</span></div></div>
    </div>`;
  }

  private buildingPicker() {
    const bs = this.list?.buildings ?? [];
    if (bs.length < 2) return nothing;
    const items: DropdownItem[] = bs.map((b) => ({ id: b.id, label: b.name }));
    return html`<sw-dropdown dd-size="sm" label=${tr('בניין')} icon="building" .items=${items} .value=${this.buildingId} data-building-picker
      @change=${(e: CustomEvent<{ id: string }>) => this.pickBuilding(e.detail.id)}></sw-dropdown>`;
  }

  private chargePicker() {
    const cs = this.list?.charges ?? [];
    if (!cs.length) return nothing;
    const items: DropdownItem[] = cs.map((c) => ({ id: c.id, label: `${c.title} · ${this.priceOf(c)}` }));
    return html`<sw-dropdown class="charge-picker" block label=${tr('דרישת תשלום')} .items=${items} .value=${this.chargeId} data-charge-picker
      @change=${(e: CustomEvent<{ id: string }>) => void this.pickCharge(e.detail.id)}></sw-dropdown>`;
  }

  private chargesPanel() {
    const l = this.list;
    const per = this.lists.paged ? this.chargesFit.rows : Math.max(1, l?.limit ?? 1);
    const pages = this.lists.paged ? pagesOf(l?.total ?? 0, per) : 1;
    const manage = this.canManageBuilding();
    return html`<section class="panel charges" data-charges>
      <h2><span class="t">${tr('דרישות תשלום')}</span><small class="num">${l ? String(l.total) : ''}</small></h2>
      <div class="list scrollable grow" role="list" aria-label=${tr('דרישות תשלום')}>
        ${(l?.charges ?? []).slice(0, per).map((c) => {
          const k = kpisOf(c.counts);
          const done = k.counts.paid + k.counts.exempt;
          return html`<div role="listitem"><button type="button" class="well" data-charge=${c.id} aria-current=${c.id === this.chargeId ? 'true' : 'false'} @click=${() => void this.pickCharge(c.id)}>
            <div class="tx"><b title=${c.title}>${c.title}</b>
              <small>${recurrenceText(c.recurrence)} · ${c.recurrence === 'monthly' ? periodText(c.period, this.textLang()) : tr('עד {d}', { d: dayOf(c.due_date) })} · ${tr('{n}/{t} הסתיימו', { n: done, t: k.total })}</small>
              <div class="bar-meter" aria-hidden="true"><i style="--p:${k.total ? Math.round((done / k.total) * 100) : 0}%"></i></div></div>
            <span class="tags">${c.state === 'closed' ? html`<span class="tag">${tr('סגורה')}</span>` : k.counts.reported ? html`<span class="tag acc num">${tr('{n} לאישור', { n: k.counts.reported })}</span>` : k.counts.late ? html`<span class="tag bad num">${tr('{n} באיחור', { n: k.counts.late })}</span>` : nothing}
              <span class="amt num">${this.priceOf(c)}</span></span>
          </button></div>`;
        })}
        ${l && !l.charges.length ? html`<sw-state-panel icon="list" state="empty" compact quiet heading=${this.filter === 'closed' ? tr('אין דרישות סגורות') : tr('אין דרישות תשלום')}
          hint=${manage ? tr('פתחו דרישה חדשה - חד-פעמית או חודשית.') : tr('כשהוועד יפתח דרישה, היא תופיע כאן.')} data-no-charges></sw-state-panel>` : nothing}
      </div>
      ${pages > 1 ? html`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${pages}
        @page-change=${(e: CustomEvent<{ page: number }>) => { this.listFirst = (e.detail.page - 1) * per; this.repick = true; void this.loadList(); }}></sw-pager></div>` : nothing}
    </section>`;
  }

  private picturePanel() {
    const d = this.detail;
    if (this.detailError && !d) {
      return html`<section class="panel" data-step="building" ?data-on=${this.step === 'building'}><sw-state-panel state="error" compact heading=${tr('הדרישה לא נטענה')} hint=${this.detailError}
        actionLabel=${tr('לנסות שוב')} @action=${() => void this.pickCharge(this.chargeId)}></sw-state-panel></section>`;
    }
    if (!d) {
      return html`<section class="panel" data-step="building" ?data-on=${this.step === 'building'} data-payments-picture="">
        ${this.chargeId ? html`<sw-state-panel state="loading" compact></sw-state-panel>`
          : html`<sw-state-panel icon="building" state="empty" quiet heading=${tr('בחרו דרישת תשלום')} hint=${tr('תמונת הבניין תראה את מצב התשלום של כל יחידה.')}></sw-state-panel>`}</section>`;
    }
    const c = d.charge;
    const periods: DropdownItem[] = d.periods.map((p) => ({ id: p, label: periodText(p, this.textLang()) }));
    const k = kpisOf(d.counts);
    return html`<section class="panel" data-step="building" ?data-on=${this.step === 'building'} data-payments-picture=${c.id}>
      <h2><span class="t" title=${c.title}>${c.title}</span><small>${this.priceOf(c)} · ${recurrenceText(c.recurrence)}${c.state === 'closed' ? ` · ${tr('סגורה')}` : ''}</small><span class="sp"></span>
        ${c.recurrence === 'monthly' && periods.length > 1 ? html`<sw-dropdown dd-size="sm" label=${tr('תקופה')} .items=${periods} .value=${d.period} data-period
          @change=${(e: CustomEvent<{ id: string }>) => void this.pickCharge(c.id, e.detail.id)}></sw-dropdown>` : html`<span class="tag" data-period=${d.period}>${periodText(d.period, this.textLang())}</span>`}</h2>
      ${this.detailError ? html`<div class="err" role="alert">${this.detailError}</div>` : nothing}
      <tenants-payments-picture .floors=${d.floors} name=${c.building_name} selected=${this.unitId}
        caption=${tr('{n}/{t} שולמו · עד {d}', { n: k.counts.paid, t: k.total, d: dayOf(d.rows[0]?.due_date ?? c.due_date) })}
        @unit-pick=${(e: CustomEvent<{ id: string }>) => this.pickUnit(e.detail.id)}></tenants-payments-picture>
      <div class="legend" aria-hidden="true">
        ${STATES.map((s) => html`<span><i class=${s === 'exempt' ? 'ex' : ''} style="--c:${STATE_SWATCH[s]}"></i>${stateText(s)}</span>`)}
      </div>
    </section>`;
  }

  private attention(d: TenantChargeDetail) {
    const rows = d.rows.filter((r) => r.state === 'reported' || r.state === 'late').sort((a, b) => (a.state === b.state ? 0 : a.state === 'reported' ? -1 : 1));
    const per = perPageFor(this.lists.paged, this.attentionFit.rows, rows.length);
    const pages = pagesOf(rows.length, per);
    const page = Math.min(this.attentionPage, pages);
    return html`<section class="panel" data-step="unit" ?data-on=${this.step === 'unit'} data-payments-unit="">
      <h2><span class="t">${tr('דורש טיפול')}</span><small class="num">${rows.length}</small></h2>
      ${rows.length ? html`<div class="rows scrollable" role="list" aria-label=${tr('דורש טיפול')}>
          ${rows.slice((page - 1) * per, page * per).map((r) => html`<div role="listitem"><button type="button" class="well" data-attention=${r.unit_id} @click=${() => this.pickUnit(r.unit_id)}>
            <span class="no" title=${r.unit_label}>${r.unit_label}</span>
            <div class="tx"><b title=${unitName(r)}>${unitName(r)}</b><small>${r.floor_name}${r.reported_at ? ` · ${tr('דווח ב-{d}', { d: instantOf(r.reported_at) })}` : ''}</small></div>
            <span class="tag ${stateTag(r.state)}">${stateText(r.state)}</span></button></div>`)}
        </div>
        ${pages > 1 ? html`<div class="foot"><span></span><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.attentionPage = e.detail.page)}></sw-pager></div>` : nothing}`
        : html`<sw-state-panel icon="check" state="empty" quiet heading=${tr('אין מה לאשר')} hint=${tr('אין דיווחים שממתינים לאישור ואין יחידות באיחור. בחרו יחידה בתמונה כדי לראות אותה.')}></sw-state-panel>`}
      <p class="hint" data-mode=${d.mode}>${this.modeText(d.mode)}</p>
    </section>`;
  }

  /** TENANTS-PAY-BY-SIZE-2730: how a demand prices its units - its amount, "by unit kind", or its rate per square metre. */
  private priceOf(c: TenantCharge): string {
    return splitLabelOf({ ...c, split: c.split ?? 'same', area_rate_minor: c.area_rate_minor ?? null }, this.textLang(), SPLIT_WORDS);
  }

  private modeText(mode: TenantChargeDetail['mode']): string {
    return mode === 'treasurer_only' ? tr('רק הגזבר מסמן תשלום. לדיירים אין כפתור "שילמתי".')
      : mode === 'report_enough' ? tr('דיווח "שילמתי" של דייר מסמן מיד "שולם".')
      : tr('דיווח "שילמתי" של דייר ממתין לאישור עם אמצעי תשלום ואסמכתה.');
  }

  private unitPanel() {
    const d = this.detail;
    if (!d) return html`<section class="panel" data-step="unit" ?data-on=${this.step === 'unit'} data-payments-unit=""></section>`;
    const row = this.unitId ? d.rows.find((r) => r.unit_id === this.unitId) : undefined;
    if (!row) return this.attention(d);
    const c = d.charge;
    const manage = d.can_manage;
    const marks = manage ? marksFor(row.state) : [];
    const bad = (f: string) => this.markFields.includes(f);
    // TENANTS-ANSWERS-B-2690 Q14: the residents' "I paid" notes - a row of their own while the treasurer decides (a reported row has the
    // fewest facts); after the decision, and on a tablet where the decision fills the card, they join the report's line (one line, its
    // title holds all), so the panel never grows past its height
    const notes = notesOf(row);
    const noteRow = notes.length > 0 && row.state === 'reported';
    return html`<section class="panel" data-step="unit" ?data-on=${this.step === 'unit'} data-payments-unit=${row.unit_id}>
      <h2><button type="button" class="pill mini" data-back aria-label=${tr('חזרה לרשימה')} @click=${() => { this.unitId = ''; this.resetMark(); }}><sw-icon name="list" size="15"></sw-icon></button>
        <span class="t" title=${unitName(row)}>${unitName(row)}</span><small>${row.floor_name}</small><span class="sp"></span>
        <span class="tag ${stateTag(row.state)}" data-row-state=${row.state}>${stateText(row.state)}</span></h2>
      <dl class="facts">
        <dt>${tr('סכום')}</dt><dd class="num" data-row-amount>${this.money(c, row.amount_minor ?? c.amount_minor)}${row.area_centi ? ` · ${tr('{area} מ"ר', { area: areaText(row.area_centi, this.textLang()) })}` : ''}</dd>
        <dt>${tr('תאריך יעד')}</dt><dd>${dayOf(row.due_date)}</dd>
        ${row.reported_at ? html`<dt>${tr('דיווח "שילמתי"')}</dt><dd title=${notes.join(' · ')}>${instantOf(row.reported_at)}${row.reporters?.length ? ` · ${row.reporters.map((p) => p.name || tr('כרטיס שנמחק')).join(', ')}` : ''}${notes.length ? html`<span class="note-inline" ?data-with-row=${noteRow} data-report-note>${notes.join(' · ')}</span>` : nothing}</dd>` : nothing}
        ${noteRow ? html`<dt data-note-row>${tr('הערת הדייר')}</dt><dd data-note-row data-report-note title=${notes.join(' · ')}>${notes.join(' · ')}</dd>` : nothing}
        ${row.state === 'paid' ? html`<dt>${tr('אמצעי')}</dt><dd>${row.paid_via === 'report' ? tr('לפי דיווח הדייר') : meansText(row.means)}</dd>
          ${row.reference ? html`<dt>${tr('אסמכתה')}</dt><dd title=${row.reference}>${row.reference}</dd>` : nothing}` : nothing}
        ${row.decided_at ? html`<dt>${tr('עודכן')}</dt><dd>${instantOf(row.decided_at)}</dd>` : nothing}
      </dl>
      ${marks.includes('paid') ? html`<div class="act" data-approve>
          <sw-segmented block label=${tr('אמצעי תשלום')} .options=${MEANS.map((m) => ({ value: m, label: meansText(m) }))} .value=${this.means} data-means
            ?data-invalid=${bad('means')} @change=${(e: CustomEvent<{ value: string }>) => { this.means = e.detail.value as Means; this.markFields = this.markFields.filter((f) => f !== 'means'); }}></sw-segmented>
          <sw-field label=${tr('אסמכתה')} hint=${tr('מספר קבלה או אסמכתה קצרה. לא מספר כרטיס או חשבון.')}>
            <input data-reference maxlength=${REFERENCE_MAX} autocomplete="off" .value=${this.reference} aria-invalid=${bad('reference') ? 'true' : 'false'}
              @input=${(e: Event) => { this.reference = (e.target as HTMLInputElement).value; this.markFields = this.markFields.filter((f) => f !== 'reference'); }} />
          </sw-field>
          <div class="row"><button type="button" class="pill primary" data-mark="paid" ?disabled=${this.busy} @click=${() => void this.mark(row, 'paid')}>
            <sw-icon name="check" size="16"></sw-icon>${row.state === 'reported' ? tr('אישור התשלום') : tr('סימון כשולם')}</button></div>
        </div>` : nothing}
      ${this.markError ? html`<div class="err" role="alert" data-mark-error>${this.markError}</div>` : nothing}
      ${marks.length ? html`<div class="row wrap">
          ${marks.includes('exempt') ? html`<button type="button" class="pill" data-mark="exempt" ?disabled=${this.busy} @click=${() => void this.mark(row, 'exempt')}>${tr('פטור')}</button>` : nothing}
          ${marks.includes('unpaid') ? html`<button type="button" class="pill" data-mark="unpaid" ?disabled=${this.busy} @click=${() => void this.mark(row, 'unpaid')}>${row.state === 'reported' ? tr('דחיית הדיווח') : tr('חזרה ל"לא שולם"')}</button>` : nothing}
        </div>` : html`<p class="hint">${tr('צפייה בלבד: סימון תשלומים שמור לגזבר ולמי שקיבל הרשאה לנהל תשלומים.')}</p>`}
      <p class="hint mode-note" ?data-with-marks=${marks.length > 0}>${this.modeText(d.mode)}</p>
    </section>`;
  }

  /** TENANTS-PAY-BY-SIZE-2730: the amount part of the form - one amount, an amount per kind, or a rate per square metre. */
  private amountFields(f: ChargeForm, err: (field: ChargeField) => unknown) {
    if (f.split === 'kind') {
      return html`<div class="full" data-kind-amounts><div class="kgrid" role="group" aria-label=${tr('סכום לכל סוג יחידה')}>
          ${KINDS.map((k) => html`<sw-field label=${kindWord(k, 'one', this.types, this.structure).text}><input data-kind-amount=${k} inputmode="decimal" dir="ltr" .value=${f.kindAmounts[k]}
            @input=${(e: Event) => this.setForm({ kindAmounts: { ...f.kindAmounts, [k]: (e.target as HTMLInputElement).value } })} /></sw-field>`)}</div>
        <p class="hint">${tr('סוג בלי סכום לא נכלל בדרישה.')}</p>${err('kind_amounts')}</div>`;
    }
    if (f.split === 'area') {
      return html`<sw-field label=${tr('תעריף למ"ר')} hint=${f.currency === 'ILS' ? tr('השטח של כל יחידה מתוך מבנה הבניין, כפול התעריף, מעוגל לשקל שלם.')
          : tr('השטח של כל יחידה מתוך מבנה הבניין, כפול התעריף, מעוגל לסכום שלם במטבע.')}>
        <input data-f="rate" inputmode="decimal" dir="ltr" .value=${f.rate} @input=${(e: Event) => this.setForm({ rate: (e.target as HTMLInputElement).value })} />${err('area_rate_minor')}</sw-field>`;
    }
    return html`<sw-field label=${tr('סכום ליחידה')}><input data-f="amount" inputmode="decimal" dir="ltr" .value=${f.amount} @input=${(e: Event) => this.setForm({ amount: (e.target as HTMLInputElement).value })} />${err('amount_minor')}</sw-field>`;
  }

  /** PAYMENT-ASK-ONCE-2820: the building has this demand already. It is said, and another one can be opened all the same. */
  private samePart(same: TenantChargePreview['same']) {
    if (!same.length) return nothing;
    const day = instantOf(same[0].created_at);
    const text = same.length > 1 ? tr('כבר יש בבניין כמה דרישות עם אותה כותרת ואותו סכום. האחרונה נפתחה ב-{day}.', { day })
      : same[0].state === 'closed' ? tr('כבר הייתה בבניין דרישה עם אותה כותרת, אותו סכום ואותו תאריך יעד. היא נפתחה ב-{day} ונסגרה.', { day })
      : same[0].recurrence === 'monthly' ? tr('כבר פתוחה בבניין דרישה חודשית עם אותה כותרת ואותו סכום, מ-{day}. אם תיפתח עוד אחת, דיירים יתבקשו לשלם פעמיים.', { day })
      : tr('כבר יש בבניין דרישה עם אותה כותרת, אותו סכום ואותו תאריך יעד. היא נפתחה ב-{day}. אם תיפתח עוד אחת, דיירים יתבקשו לשלם פעמיים.', { day });
    return html`<div class="same" role="status" data-preview-same><sw-icon name="warning" size="16"></sw-icon><span>${text}</span></div>`;
  }

  /** TENANTS-PAY-BY-SIZE-2730: every unit of the new demand with its amount (paged), before it is opened. */
  private previewPart(p: TenantChargePreview) {
    const lang = this.textLang();
    const pages = pagesOf(p.units.length, PREVIEW_PER_PAGE);
    const page = Math.min(this.previewPage, pages);
    const shown = p.units.slice((page - 1) * PREVIEW_PER_PAGE, page * PREVIEW_PER_PAGE);
    const noArea = p.units.some((u) => u.problem === 'no_area');
    return html`<div class="pv" data-preview>
      <p class="pv-sum" data-preview-total>${tr('{n} יחידות · סה"כ {total}', { n: p.count, total: moneyText(p.total_minor, p.currency, lang) })}</p>
      ${this.samePart(p.same)}
      ${p.problems ? html`<div class="err" role="alert" data-preview-problems>${tr('אי אפשר לחשב סכום ל-{n} יחידות, והן מסומנות ברשימה. הדרישה תיפתח כשלכל יחידה יהיה סכום.', { n: p.problems })}
        ${noArea ? tr('את השטח מזינים במסך "מבנה הבניין".') : tr('אפשר לתת סכום לסוג שלהן או להוציא אותן מהדרישה.')}</div>` : nothing}
      <div class="pv-list" role="list" aria-label=${tr('הסכום של כל יחידה')} data-preview-list>
        ${shown.map((u) => html`<div role="listitem" class="pv-row" data-preview-row=${u.unit_id} data-problem=${u.problem ?? nothing}>
          <span class="tx">${unitName(u)} <small>· ${u.floor_name}${u.unit_type === u.unit_kind ? '' : ` · ${behavesText(u.unit_kind, this.types)}`}${u.area_centi ? ` · ${tr('{area} מ"ר', { area: areaText(u.area_centi, lang) })}` : ''}</small></span>
          <b class="num">${u.amount_minor !== null ? moneyText(u.amount_minor, p.currency, lang) : problemText(u.problem)}</b></div>`)}
      </div>
      ${pages > 1 ? html`<div class="foot"><span></span><sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.previewPage = e.detail.page)}></sw-pager></div>` : nothing}
      ${this.formMessage ? html`<div class="err" role="alert" data-form-error>${this.formMessage}</div>` : nothing}
    </div>`;
  }

  private newDialog() {
    if (!this.newOpen) return nothing;
    const f = this.form;
    const err = (field: ChargeField) => {
      const e = this.formErrors[field];
      const text = e === 'required' && field === 'kind_amounts' ? tr('כתבו סכום לסוג אחד לפחות.')
        : e === 'required' ? tr('שדה חובה.') : e === 'too_long' ? tr('הטקסט ארוך מדי.') : e === 'amount' ? tr('כתבו סכום חיובי, עד שתי ספרות אחרי הנקודה.')
        : e === 'date' ? tr('בחרו תאריך.') : e === 'audience' ? tr('בחרו למי הדרישה.') : e === 'card_like' ? tr('הטקסט נראה כמו מספר כרטיס או חשבון. אין לרשום כאן פרטי תשלום.')
        : e === 'date_window' ? tr('תאריך התשלום רחוק מדי. בדרישה חודשית: עד חודש אחורה ועד שנה קדימה; בדרישה חד-פעמית: עד שנה לכל כיוון.')
        : e === 'link' ? tr('הקישור לא תקין. כתבו כתובת https מלאה של אתר התשלום, בלי שם משתמש לפני הכתובת.') : this.formRefusal?.fields?.includes(field) ? this.formMessage : '';
      return text ? html`<span slot="message" class="err" role="alert" data-field-error=${field}>${text}</span>` : nothing;
    };
    const floors = [...(this.structure?.floors ?? [])].sort((a, b) => b.level - a.level);
    const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
    const currencies: DropdownItem[] = CURRENCIES.map((c) => ({ id: c, label: c === 'ILS' ? tr('שקל (₪)') : c === 'USD' ? tr('דולר ($)') : tr('אירו (€)') }));
    const building = this.list?.buildings.find((b) => b.id === this.buildingId)?.name ?? '';
    if (this.newStep === 'preview' && this.preview) {
      return html`<sw-dialog open wide heading=${tr('תצוגה מקדימה: {title}', { title: f.title.trim() })} subheading=${`${building} · ${splitText(f.split)}`} @close=${() => (this.newOpen = false)}>
        ${this.previewPart(this.preview)}
        <div class="foot" slot="footer">
          <button type="button" class="pill" data-preview-back @click=${() => { this.newStep = 'form'; this.formMessage = ''; this.formRefusal = null; }}>${tr('חזרה לעריכה')}</button>
          <button type="button" class="pill primary" data-save-charge ?disabled=${this.busy || this.preview.problems > 0} @click=${() => void this.saveNew()}>${tr('פתיחת הדרישה')}</button>
        </div>
      </sw-dialog>`;
    }
    return html`<sw-dialog open wide heading=${tr('דרישת תשלום חדשה')} subheading=${building} @close=${() => (this.newOpen = false)}>
      <div class="fgrid" data-new-charge>
        <sw-field class="full" label=${tr('כותרת')}><input data-f="title" maxlength="100" .value=${f.title} placeholder=${tr('למשל: ועד בית ינואר')} @input=${(e: Event) => this.setForm({ title: (e.target as HTMLInputElement).value })} />${err('title')}</sw-field>
        <sw-segmented class="full" block label=${tr('הסכום של כל יחידה')} .options=${SPLITS.map((x) => ({ value: x, label: splitText(x) }))} .value=${f.split} data-f="split"
          @change=${(e: CustomEvent<{ value: string }>) => this.setForm({ split: e.detail.value as ChargeForm['split'] })}></sw-segmented>
        ${this.amountFields(f, err)}
        <sw-dropdown block label=${tr('מטבע')} .items=${currencies} .value=${f.currency} data-f="currency" @change=${(e: CustomEvent<{ id: string }>) => this.setForm({ currency: e.detail.id as ChargeForm['currency'] })}></sw-dropdown>
        <sw-field label=${f.recurrence === 'monthly' ? tr('תאריך יעד ראשון') : tr('תאריך יעד')}><input data-f="due" type="date" lang=${dateInputLang()} .value=${f.due_date} @input=${(e: Event) => this.setForm({ due_date: (e.target as HTMLInputElement).value })} />${err('due_date')}</sw-field>
        <sw-segmented block label=${tr('חזרה')} .options=${[{ value: 'once', label: recurrenceText('once') }, { value: 'monthly', label: recurrenceText('monthly') }]} .value=${f.recurrence} data-f="recurrence"
          @change=${(e: CustomEvent<{ value: string }>) => this.setForm({ recurrence: e.detail.value as ChargeForm['recurrence'] })}></sw-segmented>
        <sw-segmented class="full" block label=${tr('למי')} .options=${[{ value: 'all', label: tr('כל הבניין') }, { value: 'floors', label: tr('קומות') }, { value: 'units', label: tr('יחידות') }]} .value=${f.scope} data-f="scope"
          @change=${(e: CustomEvent<{ value: string }>) => this.setForm({ scope: e.detail.value as ChargeForm['scope'] })}></sw-segmented>
        ${f.scope === 'floors' ? html`<div class="full chips" role="group" aria-label=${tr('קומות')} data-floors>
          ${floors.map((x) => html`<button type="button" class="pill mini" aria-pressed=${f.floors.includes(x.id) ? 'true' : 'false'} @click=${() => this.setForm({ floors: toggle(f.floors, x.id) })}>${x.name}</button>`)}</div>` : nothing}
        ${f.scope === 'units' ? html`<div class="full chips" role="group" aria-label=${tr('יחידות')} data-units>
          ${floors.flatMap((x) => x.units).map((u) => html`<button type="button" class="pill mini" aria-pressed=${f.units.includes(u.id) ? 'true' : 'false'} @click=${() => this.setForm({ units: toggle(f.units, u.id) })}>${unitName(u)}</button>`)}</div>` : nothing}
        ${f.scope !== 'units' && f.split !== 'kind' && this.types.length ? html`<div class="full chips" role="group" aria-label=${tr('סוגי יחידות')} data-kinds>
          ${KINDS.map((k) => { const w = kindWord(k, 'many', this.types, this.structure);
            return html`<button type="button" class="pill mini" data-kind-pick=${k} title=${w.full} aria-pressed=${f.kinds.includes(k) ? 'true' : 'false'} @click=${() => this.setForm({ kinds: toggle(f.kinds, k) })}>${w.text}</button>`; })}</div>` : nothing}
        ${this.formErrors.audience ? html`<div class="full">${err('audience')}</div>` : nothing}
        <sw-field label=${tr('למי משלמים')} hint=${tr('למשל: גזבר הוועד')}><input data-f="payee" maxlength="140" .value=${f.payee} @input=${(e: Event) => this.setForm({ payee: (e.target as HTMLInputElement).value })} />${err('payee')}</sw-field>
        <sw-field label=${tr('קישור לתשלום (רשות)')}><input data-f="link" dir="ltr" inputmode="url" maxlength="220" .value=${f.pay_link} placeholder="https://" @input=${(e: Event) => this.setForm({ pay_link: (e.target as HTMLInputElement).value })} />${err('pay_link')}</sw-field>
        <p class="full hint">${tr('אין כאן שדה לכרטיס אשראי, לחשבון בנק או להוראת קבע: התשלום עצמו נעשה מחוץ למערכת, והמערכת עוקבת רק אחרי המצב.')}</p>
        ${this.formMessage && !this.formRefusal?.fields?.length ? html`<div class="full err" role="alert" data-form-error>${this.formMessage}</div>` : nothing}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${() => (this.newOpen = false)}>${tr('ביטול')}</button>
        <button type="button" class="pill primary" data-preview-charge ?disabled=${this.busy} @click=${() => void this.previewNew()}>${tr('תצוגה מקדימה')}</button>
      </div>
    </sw-dialog>`;
  }

  private canManageBuilding(): boolean {
    return !!this.list?.buildings.find((b) => b.id === this.buildingId)?.can_manage;
  }

  render() {
    if (this.off) return html`<sw-state-panel icon="list" state="empty" heading=${tr('מעקב התשלומים לא פעיל')} hint=${tr('המודול כבוי, הלשונית כבויה בבניינים, או שאין לכם הרשאה לראות תשלומים.')} data-payments-off></sw-state-panel>`;
    if (this.loadError) return html`<sw-state-panel state="error" heading=${tr('התשלומים לא נטענו')} hint=${this.loadError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.loadList()}></sw-state-panel>`;
    const l = this.list;
    if (!l) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!l.buildings.length) {
      return html`<sw-state-panel icon="building" state="empty" heading=${tr('אין בניינים להצגה')} hint=${tr('אין בניין שמעקב התשלומים פעיל בו ומותר לכם לראות אותו.')} data-no-buildings></sw-state-panel>`;
    }
    const d = this.detail;
    const manage = this.canManageBuilding();
    return html`
      <div class="bar">
        <sw-segmented label=${tr('הצגה')} .options=${[{ value: 'open', label: tr('פתוחות') }, { value: 'closed', label: tr('סגורות') }, { value: 'all', label: tr('הכול') }]} .value=${this.filter} data-filter
          @change=${(e: CustomEvent<{ value: string }>) => { this.filter = e.detail.value as 'open' | 'closed' | 'all'; this.listFirst = 0; this.chargeId = ''; void this.loadList(); }}></sw-segmented>
        ${this.buildingPicker()}
        ${this.chargePicker()}
        <span class="sp"></span>
        ${d ? html`<button type="button" class="pill" data-export @click=${() => void this.exportPeriod()}><sw-icon name="download" size="16"></sw-icon><span class="lb">${tr('ייצוא')}</span></button>` : nothing}
        ${d && d.can_manage && d.charge.state === 'open' ? html`<button type="button" class="pill" data-close-charge @click=${() => void this.closeDemand()}><sw-icon name="lock" size="16"></sw-icon><span class="lb">${tr('סגירת הדרישה')}</span></button>` : nothing}
        ${d && d.can_delete ? html`<button type="button" class="pill danger" data-delete-charge aria-label=${tr('מחיקת הדרישה')} title=${tr('אפשר למחוק דרישה שאף אחד עוד לא שילם, דיווח או קיבל עליה פטור')} @click=${() => void this.deleteDemand()}><sw-icon name="trash" size="16"></sw-icon><span class="lb">${tr('מחיקה')}</span></button>` : nothing}
        ${manage ? html`<button type="button" class="pill primary" data-new-charge-open @click=${() => void this.openNew()}><sw-icon name="plus" size="16"></sw-icon><span class="lb">${tr('דרישה חדשה')}</span></button>` : nothing}
      </div>
      ${this.notice ? html`<div class="notice" role="status" data-notice>${this.notice}</div>` : nothing}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${tr('תצוגה')} .options=${[{ value: 'building', label: tr('הבניין') }, { value: 'unit', label: tr('היחידה') }]} .value=${this.step}
        @change=${(e: CustomEvent<{ value: string }>) => (this.step = e.detail.value as Step)}></sw-segmented>
      <div class="cols">${this.chargesPanel()}${this.picturePanel()}${this.unitPanel()}</div>
      ${this.newDialog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-payments': TenantsPayments;
  }
}
