import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-dropdown';
import '../components/sw-segmented';
import '../components/sw-icon';
import type { DropdownItem } from '../components/sw-dropdown';
import { ApiError, describeError } from '../api/client';
import { dateInputLang } from '../api/day-format';
import type { TenantCardDetail } from '../api/generated/wire-tenants';
import { createCard, patchCard } from './residents-api';
import {
  addsNumber, CONSENTS, createBody, formOf, NAME_MAX, NOTE_MAX, opensNumberWatch, patchBody, phoneChangeWarning, phoneUsage, refusalOf, ROLES, validateForm,
  type CardForm, type FieldError, type Refusal,
} from './residents-logic';
import { CONSENT_TEXT, ROLE_TEXT } from './residents-words';
import { residentsCss } from './residents-styles';
import { tr } from '../i18n/msg/tenants-residents';
import { customersOn } from '../customer-card/switch'; // CUSTOMER-CARD-2780: the customer behind a new card, while its switch is on
import { residentThere, savingCustomer } from '../customer-card/doors';
import type { CustomerOfCard } from '../customer-card/card-customer';
import { turnoverDialog, turnoverDone, turnoverNext, type TurnoverEnd } from '../customer-card/turnover';

type FieldName = 'name' | 'phone' | 'lives_until' | 'note';
// i18n-keep: each language is named in its own language (as in the language switch)
const LANG_OPTIONS = [{ value: 'he', label: 'עברית' }, { value: 'en', label: 'English' }];

/**
 * TENANTS-RESIDENTS-2690 `<tenants-resident-editor>`: the dialog that creates a resident card in a unit or edits one (the core's
 * POST /tenants/cards and PATCH /tenants/cards/{id} with the card's revision). The stored number is never in the form: an edit types
 * a NEW number or removes it, and the dialog says first that a new number ends the card's paired phones and clears its WhatsApp
 * consent (the core does both). The apartment's number count against the limit X ("2 of 4 numbers") is shown, and a save that would
 * pass it is stopped here and by the core (409 tenants_phone_limit). Every refusal is shown at its field or above the keys.
 * Events: `saved` {card} (bubbling, composed), `close`.
 */
@customElement('tenants-resident-editor')
export class TenantsResidentEditor extends LitElement {
  @property({ type: Boolean }) open = false;
  /** null = a new card in `unitId`. */
  @property({ attribute: false }) card: TenantCardDetail | null = null;
  @property() unitId = '';
  @property() unitName = '';
  /** The distinct numbers the unit's live cards hold now, and the limit X of the building. */
  @property({ type: Number }) unitPhones = 0;
  @property({ type: Number }) limit = 0;
  @state() private form: CardForm = formOf();
  @state() private errors: Partial<Record<FieldName, FieldError>> = {};
  @state() private refusal: Refusal | null = null;
  @state() private failure = '';
  @state() private busy = false;
  /** CUSTOMER-CARD-2780: the customer of the unit another one comes in place of; the form then goes on in the turnover. */
  @state() private turns = '';
  @state() private turning = false;
  /** The customer of the unit was replaced from this form; the resident's card is still to be saved. */
  @state() private turned = false;

  static styles = [residentsCss, css`
    :host { display: contents; }
    .full { grid-column: 1 / -1; }
    .usage { display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .note-box { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .note-box.saved { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .note-box.bad { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .named { display: flex; flex-direction: column; gap: var(--sw-s-1); min-inline-size: 0; }
    .named .cap { font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-weight: var(--sw-fw-medium); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .foot { display: flex; justify-content: flex-end; gap: var(--sw-s-2); inline-size: 100%; }
    textarea { resize: none; }
    /* TENANTS-MOVE-PAY-DATES-2730 / TENANTS-EDITOR-PHONE-FIT-2730: on the phone (the form's one-column breakpoint, residents-styles.ts)
       the two date hints are the inputs' titles, not lines of their own, and the two dates sit side by side as on the desktop; every
       other field keeps its own full row. The 390 x 844 editor held 50 px more than its dialog shows (the form's row gap 12 -> 8 px
       takes the rest). Nothing is hidden: the same fields, the same texts. */
    @media (max-width: 56.1875em) { /* 899px */
      .form { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2) var(--sw-s-3); }
      .form > :not(sw-field[data-date]) { grid-column: 1 / -1; }
      /* the titles stand beside their keys, so that the form is not taller */
      .named { flex-direction: row; align-items: center; gap: var(--sw-s-3); }
      .named .cap { flex: none; max-inline-size: 40%; }
      .named :is(sw-segmented, sw-dropdown) { flex: 1; min-inline-size: 0; }
      sw-field[data-date]::part(hint) { display: none; }
    }
    /* RESIDENT-BILLS-2790: a new number brings a warning of a few lines. The hint that says how to keep the old one has nothing to say then,
       and the rows stand closer, so that the form is still not taller than its dialog: on the phone, and on a low screen (1024 x 768) */
    @media (max-width: 56.1875em), (max-height: 50em) {
      .form[data-new-number] { row-gap: var(--sw-s-1); }
      .form[data-new-number] sw-field[data-phone]::part(hint) { display: none; }
    }
  `];

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('open') && this.open) {
      this.form = formOf(this.card);
      this.errors = {};
      this.refusal = null;
      this.failure = '';
      this.busy = false;
      this.turns = '';
      this.turning = false;
      this.turned = false;
      if (!this.card && customersOn()) void import('../customer-card/card-customer');
    }
  }

  private set(patch: Partial<CardForm>) {
    this.form = { ...this.form, ...patch };
    const touched = Object.keys(patch) as (keyof CardForm)[];
    if (touched.some((k) => k in this.errors)) {
      const next = { ...this.errors };
      for (const k of touched) delete next[k as FieldName];
      this.errors = next;
    }
    if (this.refusal?.field && touched.includes(this.refusal.field as keyof CardForm)) this.refusal = null;
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close'));
  }

  /** Back from the turnover with everything that was typed. Who came in still gets his own card here, unless he has one in this unit already. */
  private async fromTurnover(end: TurnoverEnd) {
    this.turning = false;
    this.turns = '';
    if (!end) return;
    this.turned = end === 'saved';
    this.dispatchEvent(new CustomEvent('customer-turned', { bubbles: true, composed: true }));
    if (!this.turned) return;
    this.busy = true; // nothing is saved from here before it is known who lives there now
    const there = await residentThere(this.unitId, this.form.name);
    this.busy = false;
    if (there) this.close();
  }

  private get usage() {
    const creating = !this.card;
    return phoneUsage(this.unitPhones, this.limit, addsNumber(creating, !!this.card?.phone_masked || !!this.card?.phone_shown, this.form));
  }

  private async save() {
    const errors = validateForm(this.form);
    this.errors = errors;
    this.failure = '';
    this.refusal = null;
    if (Object.keys(errors).length) return;
    if (this.limit > 0 && this.usage.full) {
      this.refusal = { key: 'phone_limit', field: 'phone', limit: this.limit };
      return;
    }
    this.busy = true;
    try {
      let card: TenantCardDetail;
      if (!this.card) {
        const body = createBody(this.unitId, this.form, true);
        const customer = this.renderRoot.querySelector<CustomerOfCard>('customer-of-card')?.said();
        const made = await savingCustomer({ name: this.form.name, phone: this.form.phone, place: this.unitName }, (answers) => createCard(customer ? { ...body, customer: { ...customer, ...answers } } : body));
        if (!made) return; // the question was closed: nothing was saved, the form stays
        card = made.card;
      } else {
        const body = patchBody(this.card, this.form);
        if (!body) {
          this.close();
          return;
        }
        card = (await patchCard(this.card.id, body)).card;
      }
      this.dispatchEvent(new CustomEvent('saved', { detail: { card }, bubbles: true, composed: true }));
    } catch (e) {
      if (e instanceof ApiError) {
        const r = refusalOf(e.status, e.body.code, e.body.details as Record<string, unknown> | undefined);
        this.refusal = r;
        if (r.key === 'other' || r.key === 'forbidden' || r.key === 'gone') this.failure = describeError(e);
      } else {
        this.failure = describeError(e);
      }
    } finally {
      this.busy = false;
    }
  }

  private errorText(e: FieldError | undefined, field: FieldName): string {
    if (!e) return '';
    if (e === 'required') return tr('חובה למלא שם.');
    if (e === 'too_long') return field === 'note' ? tr('עד {n} תווים.', { n: NOTE_MAX }) : tr('עד {n} תווים.', { n: NAME_MAX });
    if (e === 'format') return tr('מספר הטלפון לא נראה תקין. כתבו את כל הספרות, אפשר עם קידומת +.');
    return tr('תאריך העזיבה לפני תאריך הכניסה.');
  }

  private refusalText(r: Refusal): string {
    switch (r.key) {
      case 'phone_taken': return tr('המספר הזה כבר רשום בכרטיס אחר באותו בניין.');
      case 'phone_limit': return tr('ביחידה כבר {n} מספרי טלפון - זו המגבלה של הבניין. הסירו מספר מכרטיס אחר או בקשו מההנהלה להעלות את המגבלה.', { n: r.limit ?? this.limit });
      case 'card_moved': return tr('הכרטיס השתנה בינתיים בידי מישהו אחר. סגרו ופתחו שוב כדי לערוך את הגרסה העדכנית.');
      case 'unit_moved': return tr('היחידה השתנתה בינתיים. סגרו ונסו שוב.');
      case 'invalid': return tr('יש ערך לא תקין בטופס.');
      default: return '';
    }
  }

  /** RESIDENT-BILLS-2790: a new number ends the mark "receives bills". Null: this user is not told who has it, so only the rule is said. */
  private billsNote(): unknown {
    const marked = this.card?.sees_bills;
    if (marked === undefined || marked === false) return nothing;
    return html` <span data-bills-note>${marked ? tr('הסימון ״מקבל חשבונות״ יוסר, עד שמי שאחראי על החשבונות יסמן שוב.')
      : tr('אם הכרטיס מסומן ״מקבל חשבונות״, הסימון יוסר, עד שמי שאחראי על החשבונות יסמן שוב.')}</span>`;
  }

  private field(name: FieldName): unknown {
    const own = this.errors[name] ? this.errorText(this.errors[name], name) : this.refusal?.field === name ? this.refusalText(this.refusal) : '';
    return own ? html`<span slot="message" class="err" role="alert" data-field-error=${name}>${own}</span>` : nothing;
  }

  render() {
    if (!this.open) return nothing;
    const creating = !this.card;
    const f = this.form;
    if (this.turning)
      return turnoverDialog({
        unitId: this.unitId, customerId: this.turns, start: { name: f.name, phone: f.phone, startsOn: f.lives_from, kind: f.role === 'business' ? 'company' : 'person' },
        close: (end) => void this.fromTurnover(end),
      });
    const u = this.usage;
    const hadPhone = !creating && (!!this.card?.phone_masked || !!this.card?.phone_shown);
    const roles: DropdownItem[] = ROLES.map((r) => ({ id: r, label: ROLE_TEXT()[r] }));
    const consents = CONSENTS.map((c) => ({ value: c, label: CONSENT_TEXT()[c] }));
    const general = this.refusal && !this.refusal.field ? this.refusalText(this.refusal) : '';
    // TENANTS-PAY-NO-DATE-START-2730 / TENANTS-MOVE-START-DATE-2730: the date decides from which month the resident sees payments
    const fromHint = f.lives_from ? tr('הדייר רואה תשלומים מהחודש הזה.') : tr('ריק: תשלומים מחודש יצירת הכרטיס.');
    return html`<sw-dialog open wide heading=${creating ? tr('כרטיס דייר חדש') : tr('עריכת כרטיס דייר')} subheading=${this.unitName} ?locked=${this.busy} @close=${() => this.close()}>
      <div class="form" data-tenants-editor ?data-new-number=${phoneChangeWarning(creating, f)}>
        ${this.turned ? turnoverDone() : nothing}
        <sw-field class="full" label=${tr('שם')}>
          <input data-f="name" .value=${f.name} maxlength=${NAME_MAX + 20} autocomplete="off" @input=${(e: Event) => this.set({ name: (e.target as HTMLInputElement).value })} />
          ${this.field('name')}
        </sw-field>
        <div class="named"><span class="cap" aria-hidden="true">${tr('תפקיד')}</span>
          <sw-dropdown block label=${tr('תפקיד')} .items=${roles} .value=${f.role} data-f="role" @change=${(e: CustomEvent<{ id: string }>) => this.set({ role: e.detail.id as CardForm['role'] })}></sw-dropdown></div>
        <div class="named"><span class="cap" aria-hidden="true">${tr('שפת ההודעות')}</span>
          <sw-segmented label=${tr('שפת ההודעות')} .options=${LANG_OPTIONS} .value=${f.lang}
            @change=${(e: CustomEvent<{ value: string }>) => this.set({ lang: e.detail.value as CardForm['lang'] })}></sw-segmented></div>
        <sw-field class="full" data-phone label=${hadPhone ? tr('מספר טלפון חדש') : tr('מספר טלפון')} hint=${hadPhone ? tr('השאירו ריק כדי לשמור את המספר הקיים ({m}).', { m: this.card?.phone_masked ?? '' }) : ''}>
          <input data-f="phone" dir="ltr" inputmode="tel" autocomplete="off" .value=${f.phone} ?disabled=${f.clearPhone} @input=${(e: Event) => this.set({ phone: (e.target as HTMLInputElement).value })} />
          ${this.field('phone')}
        </sw-field>
        <div class="full usage" data-phone-usage>
          <sw-icon name="phone" size="15"></sw-icon>
          <span>${tr('מספרים ביחידה: {used} מתוך {limit}', { used: u.used, limit: this.limit })}</span>
          <span class="sp"></span>
          ${hadPhone ? html`<button type="button" class="pill mini ${f.clearPhone ? '' : 'danger'}" data-clear-phone aria-pressed=${f.clearPhone ? 'true' : 'false'}
            @click=${() => this.set({ clearPhone: !f.clearPhone, phone: '' })}>${f.clearPhone ? tr('ביטול ההסרה') : tr('הסרת המספר')}</button>` : nothing}
        </div>
        ${phoneChangeWarning(creating, f) ? html`<div class="full note-box" role="status" data-phone-change>
          <sw-icon name="warning" size="16"></sw-icon><span>${tr('שינוי המספר מנתק את כל הטלפונים שצומדו לכרטיס ומאפס את ההסכמה לוואטסאפ. הדייר יתחבר מחדש עם המספר החדש.')}${opensNumberWatch(creating, f)
            ? html` <span data-watch-note>${tr('שינוי מספר פותח 7 ימי השגחה על בקשות פרטיות.')}</span>` : nothing}${this.billsNote()}</span></div>` : nothing}
        <div class="full named"><span class="cap" aria-hidden="true">${tr('הסכמה לוואטסאפ')}</span>
          <sw-segmented label=${tr('הסכמה לוואטסאפ')} .options=${consents} .value=${f.wa_consent} data-f="consent"
            @change=${(e: CustomEvent<{ value: string }>) => this.set({ wa_consent: e.detail.value as CardForm['wa_consent'] })}></sw-segmented></div>
        <sw-field label=${tr('גר מתאריך')} data-date data-from-hint=${f.lives_from ? 'set' : 'empty'} hint=${fromHint}>
          <input data-f="from" type="date" lang=${dateInputLang()} title=${fromHint} .value=${f.lives_from} @input=${(e: Event) => this.set({ lives_from: (e.target as HTMLInputElement).value })} />
        </sw-field>
        <sw-field label=${tr('עד תאריך')} data-date hint=${tr('אחרי התאריך הוא דייר לשעבר.')}>
          <input data-f="until" type="date" lang=${dateInputLang()} title=${tr('אחרי התאריך הוא דייר לשעבר.')} .value=${f.lives_until} @input=${(e: Event) => this.set({ lives_until: (e.target as HTMLInputElement).value })} />
          ${this.field('lives_until')}
        </sw-field>
        <sw-field class="full" label=${tr('הערה פנימית')} hint=${tr('רק ההנהלה רואה.')}>
          <textarea data-f="note" rows="2" maxlength=${NOTE_MAX + 50} .value=${f.note} @input=${(e: Event) => this.set({ note: (e.target as HTMLTextAreaElement).value })}></textarea>
          ${this.field('note')}
        </sw-field>
        ${creating && customersOn() ? html`<customer-of-card class="full" .unitId=${this.unitId} place=${this.unitName} who=${f.name} phone=${f.phone} from=${f.lives_from} ?company=${f.role === 'business'}
          @turns=${(e: CustomEvent<{ customerId: string }>) => (this.turns = e.detail.customerId)}></customer-of-card>` : nothing}
        ${general ? html`<div class="full note-box bad" role="alert" data-refusal=${this.refusal?.key ?? ''}>${general}</div>` : nothing}
        ${this.failure ? html`<div class="full note-box bad" role="alert" data-failure>${this.failure}</div>` : nothing}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${() => this.close()} ?disabled=${this.busy}>${this.turned ? tr('סגירה') : tr('ביטול')}</button>
        ${this.turns ? turnoverNext(() => (this.turning = true))
          : html`<button type="button" class="pill primary" data-save ?disabled=${this.busy} @click=${() => this.save()}><sw-icon name="check" size="16"></sw-icon>${creating ? tr('יצירת הכרטיס') : tr('שמירה')}</button>`}
      </div>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-resident-editor': TenantsResidentEditor;
  }
}
