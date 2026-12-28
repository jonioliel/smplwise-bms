/**
 * CR-023 electricity (accounts, bills, customers, billing settings): the ONE module that talks to the billing API.
 * Every screen under src/screens/electricity/ and src/electricity/ imports from here and from nowhere else, so a contract
 * change is an edit in this file and in electricity-billing-mock.ts only. The wire contract is
 * docs/architecture/ELECTRICITY_BILLING_API.md (REST, error codes) and ELECTRICITY_BILL_SNAPSHOT.md (the bill document);
 * the wire types below follow them. Money, kWh and prices are decimal strings; dates are local `YYYY-MM-DD`.
 *
 * Without a backend (static preview, design review, the Playwright specs) every call is answered by the in-memory mock
 * store in ./electricity-billing-mock.ts (the schedules.ts / schedules-mock.ts pattern). The server drops every money key for
 * a caller without `energy.bills` (the keys are absent, not null); the UI never draws money without that permission.
 */
import { paymentEventText } from '../electricity/bill-payments-text';
import type { BillCredit, PaidBefore } from '../electricity/paid-before';
import type { TakeBackBody } from '../electricity/bill-payments';
import { pdfQuery, type BillPdfLang } from './bill-pdf';
import { ApiError, api, apiBlob, apiUrl, del, fieldsOf, get, patch, post, problemsOf, put } from './client';
import { accountChoices } from './customers';
import { everyPage } from './every-page';
import { canAnywhere, isApi } from './session';
import { MOCK_TODAY, mockBackend } from './electricity-billing-mock';
// the meters endpoints have ONE client (electricity-meters.ts, ELECTRICITY_INTERFACES.md section 3); this module never calls them itself
import { listMeters, type Meter } from './electricity-meters';
import { coefficients, factorLabel, type FormulaAst } from '../electricity/elec-formula';
import type { JumpChange } from '../electricity/bill-jump';
import { climbToldText, onlySilent, silentWaits } from '../electricity/before-issue-text';
import { addDays, billNumber, daysInclusive, fmtDate, fmtRange, monthShort, r2, wholeMonth } from '../electricity/elec-format';
import type { TouCheck, TouDefinition, TouNamesEn, TouTemplate } from '../electricity/elec-tou';
import { tr } from '../i18n/msg/api-electricity';
import type * as Wire from './generated/wire-consumption';
import type { Said } from '../customer-card/doors';

export type { FormulaAst, TouCheck, TouDefinition, TouTemplate };
export type BillState = Wire.EnergyBillSummary['state'];
export type PriceMode = Wire.EnergyTariffVersion['price_mode'];
export type AutoMode = Wire.EnergyAccount['auto_mode'];
export type SentHow = Wire.EnergyBillSent['how'];

export const BILL_STATE_LABEL: Record<BillState, string> = { draft: tr('טיוטה'), issued: tr('הונפק'), sent: tr('נשלח'), paid: tr('שולם'), void: tr('בוטל') };
export const BILL_STATES: BillState[] = ['draft', 'issued', 'sent', 'paid', 'void'];
export const AUTO_LABEL: Record<AutoMode, string> = { draft: tr('ליצור טיוטה'), issue: tr('להנפיק אוטומטית'), off: tr('בלי יצירה אוטומטית') };

/** Hebrew texts for the server's error codes (used when the server sends no user_message). */
export const ERROR_TEXT: Record<string, string> = {
  forbidden: tr('אין הרשאה לפעולה הזו.'),
  validation: tr('אחד השדות אינו תקין.'),
  not_found: tr('הפריט לא נמצא.'),
  revision_conflict: tr('הפריט השתנה בינתיים. רעננו ונסו שוב.'),
  formula_invalid: tr('הנוסחה אינה תקינה.'),
  formula_negative: tr('התוצאה שלילית בתקופה הזו. בדקו את הנוסחה או את המונים.'),
  formula_negative_gap: tr('התוצאה שלילית, וייתכן שהסיבה היא מונה שלא דיווח חלק מהזמן או דיווח באיחור. הכנת החשבון ביד תגיד איזה מונה ומתי.'),
  tariff_missing: tr('אין מחיר בתוקף בתאריך הזה. הגדירו מחיר בהגדרות.'),
  vat_missing: tr('אין שיעור מע״מ בתוקף בתאריך הזה. הגדירו שיעור בהגדרות.'),
  period_invalid: tr('התקופה אינה תקינה.'),
  period_overlap: tr('כבר קיים חשבון לתקופה הזו. אפשר לתקן אותו במקום ליצור חדש.'),
  draft_exists: tr('כבר קיימת טיוטה לתקופה הזו.'),
  bill_not_draft: tr('אפשר לבצע את הפעולה רק על טיוטה.'),
  bill_state: tr('הפעולה אינה אפשרית במצב הנוכחי של החשבון.'),
  reason_required: tr('צריך לכתוב סיבה.'),
  customer_number_taken: tr('מספר הלקוח כבר בשימוש.'),
  customer_number_locked: tr('אי אפשר לשנות מספר של לקוח שיש לו חשבונות ממוספרים.'),
  customer_has_accounts: tr('ללקוח יש קבוצות מונים פעילות. אי אפשר למחוק אותו.'),
  tariff_in_use: tr('התעריף בשימוש. אי אפשר למחוק אותו.'),
  version_exists: tr('כבר קיימת גרסה עם תאריך התחלה זהה.'),
  pdf_unavailable: tr('יצירת PDF אינה זמינה בהתקנה הזו.'),
  pdf_render_failed: tr('יצירת קובץ ה-PDF נכשלה. החשבון נשמר ואפשר לנסות שוב.'),
  pdf_timeout: tr('יצירת קובץ ה-PDF לקחה יותר מדי זמן. החשבון נשמר ואפשר לנסות שוב.'),
  pdf_page_limit: tr('החשבון ארוך מדי לקובץ PDF (יותר מדי עמודים).'),
  pdf_too_large: tr('קובץ ה-PDF גדול מדי. נסו לוגו קטן יותר.'),
  pdf_no_lines: tr('אין שורות בחשבון הזה (המונים לא דיווחו בתקופה); אי אפשר להפיק PDF.'),
  pdf_invalid_snapshot: tr('אי אפשר להפיק PDF: נתוני החשבון אינם שלמים. יש לחשב את החשבון מחדש או לפנות לתמיכה.'),
  logo_invalid: tr('הלוגו חייב להיות PNG או JPEG עד 1MB.'),
  tariff_definition_invalid: tr('הגדרת התעריף לפי שעות אינה תקינה.'),
  tariff_kind_mixed: tr('בתקופה יש גם מחיר קבוע וגם תעריף לפי שעות.'),
  tou_needs_interval_data: tr('לחישוב לפי שעות נדרשים נתוני רבע שעה, ולתקופה זו הם כבר לא נשמרים.'),
  nothing_changed: tr('לא בוצע שינוי.'),
};

// ------------------------------------------------------------------------------------------------ wire types
// Derived from the backend's response models (smplwise_vms/backend/smplwise/wire/energy_billing.py, generated into
// ./generated/wire-consumption.ts, code review 07:F8 step 2): each type below picks its fields from the generated one, so a field the server
// renames, drops or retypes is a compile error here. Narrowed or kept by hand, each on purpose and said where: the formula AST and the
// time-of-use definition (documents the editors own) and the bill snapshot (the sealed document, versioned by its own `schema`). A field the
// server may leave null or absent stays so here (CR-RESPONSE-MODELS-FOLLOWUP-2450): the screens draw a dash or "no data yet" for it.

type CustomerRef = Wire.EnergyCustomerRef;
/** contact fields only with energy.bills or energy.manage; `accounts` and `bills` on GET /customers/{id} */
export type Customer = Pick<Wire.EnergyCustomer, 'id' | 'customer_number' | 'name' | 'revision' | 'account_count' | 'address' | 'phone' | 'email' | 'tax_id' | 'notes' | 'notes_hidden' | 'can_edit'> & {
  accounts?: { id: string; name: string; status: string }[];
  bills?: BillSummary[];
};
interface CustomerBody {
  name: string;
  customer_number?: string;
  address: string;
  phone: string;
  email: string;
  tax_id: string;
  notes: string;
  /** CUSTOMER-CARD-2780: the answers about the customer behind him (customer-card/doors.ts), only while that switch is on. */
  customer?: Said;
}

export type TariffKind = Wire.EnergyTariff['kind'];
/** A price version: `price` null for a time-of-use version (its prices are per season and band, in `definition`, EL5); `names_en` = the
 * English names of the definition's seasons, day types and bands (CR-BE-SMALL-2440). */
export type TariffVersion = Pick<Wire.EnergyTariffVersion, 'id' | 'effective_from' | 'price' | 'price_mode' | 'definition_sha256'> & {
  definition?: TouDefinition;
  names_en?: TouNamesEn;
};
export interface TariffVersionBody {
  name: string;
  /** the flat price of a fixed tariff ('' for a time-of-use tariff) */
  price: string;
  price_mode: PriceMode;
  effective_from: string;
  /** EL5: set = a time-of-use version (the tariff's kind is fixed at creation) */
  definition?: TouDefinition | null;
}
/** What saving a corrected price does: `later_only` = sealed bills keep the old price and the new one starts at `applies_from`. */
type PlanSide = Pick<Wire.EnergyPlanSide, 'effective_from' | 'price' | 'price_mode' | 'definition_sha256'>;
export type TariffVersionPlan = Pick<Wire.EnergyVersionPlan, 'kind' | 'applies_from' | 'message_he'> & { old: PlanSide; new: PlanSide };
export type Tariff = Pick<Wire.EnergyTariff, 'id' | 'name' | 'currency' | 'kind' | 'used_by'> & { versions: TariffVersion[]; current: TariffVersion | null };
/** EL5: one special day of the time-of-use calendar (a holiday, its eve, or a cancelled generated day = regular); `generated` = the computed
 * entry a manual one replaces. */
export type CalendarDay = Wire.EnergyCalendarDay;
export type CalendarYear = Wire.EnergyCalendarYear;
export type VatRates = Wire.EnergyVatRates;

/** An account. `customer` is null when the account's customer row is gone (the server answers null, the screens show a dash); `next_period`
 * is null when the cycle has no period after today's (the screens say there is no next bill yet). */
export type Account = Pick<
  Wire.EnergyAccount,
  'id' | 'name' | 'period_months' | 'period_anchor_day' | 'period_anchor_month' | 'first_period_start' | 'timezone' | 'auto_mode' | 'status' | 'revision'
> & {
  customer: CustomerRef | null;
  formula: Omit<Wire.EnergyFormula, 'ast'> & { ast: FormulaAst };
  tariff: Pick<Wire.EnergyAccountTariff, 'id' | 'name'> & Partial<Pick<Wire.EnergyAccountTariff, 'kind' | 'price' | 'price_mode'>>;
  next_period: Wire.EnergyPeriod | null;
  last_bill: BillSummary | null;
};
export interface AccountBody {
  name: string;
  customer_id: string;
  formula: { ast: FormulaAst };
  tariff_id: string;
  period_months: 1 | 2;
  period_anchor_day: number;
  period_anchor_month: number;
  first_period_start: string;
  auto_mode: AutoMode;
}

/** `start_reading_kwh` / `end_reading_kwh`: shown when sent (the demo store sends them; this server's status answer does not). */
export type StatusMeterWire = Wire.EnergyStatusMeter & { start_reading_kwh?: string; end_reading_kwh?: string };
/** The open period so far (the server sends note objects, like BillSnapshot.notes). `period` null = the cycle has no period yet (kWh null, no
 * meters); `error_code` = the period could not be computed (kWh null, no meters: e.g. `tariff_missing`). */
export type AccountStatusWire = Pick<Wire.EnergyAccountStatus, 'period' | 'kwh_so_far' | 'notes' | 'amount_so_far' | 'error_code' | 'billing_gaps' | 'days_given_up'> & { meters: StatusMeterWire[] };

/** A bill in a list. `total` is absent from the reads answered without energy.bills (money-free): the screens show a dash then. */
export type BillSummary = Pick<
  Wire.EnergyBillSummary,
  'id' | 'account_id' | 'account_name' | 'customer' | 'number' | 'revision' | 'state' | 'origin' | 'period' | 'issue_date' | 'due_date' | 'kwh' | 'replaces_bill_id' | 'replaced_by_bill_id' | 'row_version' | 'total' | 'waits_for' | 'waits_for_period'
>;

export interface HistoryPoint {
  from: string;
  to: string;
  kwh: string | null;
  status?: 'measured' | 'partial' | 'missing';
  source?: 'bill' | 'readings' | null;
}
/** snapshot.history: the comparison series of the consumption chart (owner round 3). Absent data is absent: nothing is invented. */
export interface BillHistory {
  current: { from: string; to: string; kwh: string } | null;
  previous: HistoryPoint[];
  same_period_last_year: HistoryPoint | null;
}
interface SnapshotReading {
  at: string;
  reading_kwh: string | null;
  kind: string;
  /** METERS-RATIO-2790: only for a meter with a transformer ratio: the number written on the meter, and the ratio. */
  face_kwh?: string;
  ratio?: string;
}
export interface SnapshotMeter {
  meter_id: string;
  name: string;
  coefficient: string;
  /** kind: reading | interpolated | carried | first_reading (the meter's first stored reading, inside the period) | manual (an
   *  administrator's opening reading) | none; reading_kwh null = not captured (shown as "לא נקלט") */
  start: SnapshotReading;
  end: SnapshotReading;
  consumption_kwh: string;
  contribution_kwh: string;
  carried_in_kwh?: string;
  resets?: { at: string }[];
  /** BILL-JUMP-REMOVE-2800: false jumps that were taken off, so the consumption is less than the two readings say */
  removed?: { at: string }[];
  last_report_at?: string | null;
  reported_to_end?: boolean;
}
export interface SnapshotLine {
  from: string;
  to: string;
  kwh: string;
  price_entered: string;
  price_mode: PriceMode;
  unit_price_ex_vat: string;
  amount_ex_vat: string;
  vat_rate_percent: string;
  vat_amount: string;
  total: string;
  /** EL5: a time-of-use line names its season and band; `hours` = clock hours of the period in them */
  season?: { id: string; name_he: string; name_en?: string };
  band?: { id: string; name_he: string; name_en?: string };
  hours?: string;
}
/** EL5: snapshot.tou of a time-of-use bill (ELECTRICITY_BILL_SNAPSHOT.md section 6). */
export interface SnapshotTou {
  engine: string;
  names: { seasons: Record<string, string>; day_types: Record<string, string>; bands: Record<string, string> };
  /** CR-BE-SMALL-2440: the English names, only when the tariff has any */
  names_en?: TouNamesEn;
  versions: { tariff_version_id: string; effective_from: string; price_mode: PriceMode; definition: TouDefinition; definition_sha256: string }[];
  special_days: { date: string; kind: string; kind_he: string; name_he: string; source: string }[];
  by_band: { band: { id: string; name_he: string; name_en?: string }; kwh: string; amount_ex_vat: string; total: string; hours: string }[];
  daily: { date: string; season: string; day_type: string; kwh: string; bands: { band: string; kwh: string }[]; special: { kind: string; name_he: string } | null }[];
}
export interface BillSnapshot {
  schema: string;
  doc: { title_he: string; subtitle_he: string; is_tax_invoice: boolean };
  bill: {
    id: string;
    number: string | null;
    revision: number;
    replaces: { bill_id: string; number: string } | null;
    state: string;
    issue_date: string | null;
    due_date: string | null;
    expected_due_date: string | null;
    payment_terms: { mode: string; days: number | null; day_of_month: number | null };
  };
  /** start_utc: the instant the period starts (local midnight of `from` in the account's zone). from_time / to_time (HH:MM): only of a bill that
   *  begins or ends inside a day (TURNOVER-HOUR-AND-CARD-2800) */
  period: { from: string; to: string; days: number; start_utc?: string; end_utc?: string; timezone?: string; from_time?: string; to_time?: string };
  business: { name: string; registration_no: string; address: string; phone: string; email: string; accent_color: string; footer_note: string; logo: { sha256: string; mime: string } | null };
  customer: { id: string; customer_number: string; name: string; address: string; phone: string; email: string; tax_id: string };
  account: { id: string; name: string; tariff: { id: string; name: string; kind?: TariffKind }; formula: { text: string; sentence_he: string } };
  meters: SnapshotMeter[];
  lines: SnapshotLine[];
  /** EL5: present on a time-of-use bill only */
  tou?: SnapshotTou;
  totals: { currency: string; kwh: string; amount_ex_vat: string; vat_amount: string; total: string; vat_breakdown: { rate_percent: string; base: string; vat: string }[]; price_mode_note_he: string | null };
  /** `staff_only`: the customer does not get it (METER-CATCH-UP-HOLD-2820) */
  notes: { code: string; text_he: string; staff_only?: boolean; meter_id?: string }[];
  history: BillHistory;
  meta: { software_version: string; computed_at: string };
  /** BILL-CORRECTION-PAID-2810: on a correction of a bill that was marked as paid only (electricity/paid-before.ts) */
  paid_before?: PaidBefore;
  /** BILL-CREDIT-NEXT-2830: on a bill that what was paid above others comes off */
  credit?: BillCredit;
  /** BILL-PAPER-HOW-TO-PAY-2800: as it was on the day of issue; absent = nothing was written, the setting was off, or nothing is to pay */
  how_to_pay?: Pick<HowToPay, 'payee' | 'bank' | 'branch' | 'account' | 'link' | 'phone' | 'text'>;
  /** the first 12 hex characters of snapshot_sha256 (the server sends the full hash on the Bill) */
}
export type BillAction = Wire.EnergyBill['actions'][number];
export { pdfName, type BillPdfLang } from './bill-pdf';
/** The PDF codes of the server (GET /energy/bills/{id}/pdf): 503 render_failed / timeout (retryable), 422 page_limit / too_large / no_lines / invalid_snapshot (none of them retryable: the same bill gives the same answer), 503 unavailable. */
export type PdfErrorCode = 'pdf_render_failed' | 'pdf_timeout' | 'pdf_page_limit' | 'pdf_too_large' | 'pdf_no_lines' | 'pdf_invalid_snapshot' | 'pdf_unavailable';
export const PDF_RETRYABLE: readonly string[] = ['pdf_render_failed', 'pdf_timeout'];
/**
 * The bill's PDF: stored = an issued bill whose PDF file is saved; ready = can be produced on request; failed = the last attempt failed
 * (`error_code`, `failed_at` UTC ISO); unavailable = no PDF engine in this build. `engine`: the server names one of its two engines.
 */
export type BillPdf = Pick<Wire.EnergyBillPdf, 'state' | 'error_code' | 'failed_at'> & { engine: 'weasyprint' | 'fpdf2' | null };
export interface Bill extends BillSummary {
  snapshot: BillSnapshot;
  snapshot_sha256: Wire.EnergyBill['snapshot_sha256'];
  /** `at` is a DATE (`YYYY-MM-DD`) */
  sent: { at: string; how: SentHow; note: string } | null;
  /** `at` is a DATE (`YYYY-MM-DD`) */
  paid: { at: string; reference: string } | null;
  /** BILL-PAID-AMOUNT-2830; absent from an older server, which marks a bill as paid and takes no sum */
  payments?: Wire.BillPayments;
  paid_before_moved?: boolean;
  credit_moved?: boolean;
  void: { at: string; reason: string } | null;
  actions: BillAction[];
  /** absent from an older server: treated as "ready" */
  pdf?: BillPdf;
  /** I18N-SYSNOTES-2631: the snapshot's notes in the reader's language (`text`); absent from an older server: `snapshot.notes` */
  notes?: Wire.EnergyBill['notes'];
  /** BILL-CORRECT-CUSTOMER-2800: only on a draft (see bill-customer-note.ts) */
  changed_details?: Wire.EnergyBill['changed_details'];
  account_customer?: Wire.EnergyBill['account_customer'];
}
/** POST /energy/bills/{id}/sent: `at` a date (`YYYY-MM-DD`, default today on the server) */
interface SentBody {
  at?: string;
  how: SentHow;
  note?: string;
  row_version?: number;
  /** BILL-DATES-CHECK-2830: a day before the bill was issued was confirmed */
  before_issue?: boolean;
}
/** POST /energy/bills/{id}/paid: `at` a date (`YYYY-MM-DD`) */
interface PaidBody {
  at?: string;
  reference?: string;
  row_version?: number;
  /** how much; `client_request_id`: the same press sent again writes nothing */
  amount?: string;
  client_request_id?: string;
  /** BILL-DATES-CHECK-2830: a day before the bill was issued was confirmed */
  before_issue?: boolean;
}
type BillEventWire = Wire.EnergyBillEvent;
export type BillList = Pick<Wire.EnergyBillsPage, 'total' | 'next' | 'counts' | 'months'> & { items: BillSummary[] };
export interface BillsQuery {
  state?: BillState | '';
  from?: string;
  to?: string;
  q?: string;
  account_id?: string;
  customer_id?: string;
  /** YYYY-MM: the bills that end in it */
  month?: string;
  limit?: number;
  offset?: number;
  /** where a reading of all of them goes on: `next` of the answer before */
  after?: string;
}
export type PeriodChoice = { kind: 'last' } | { kind: 'range'; from: string; to: string };

export type PaymentTerms = Wire.EnergyPaymentTerms;
/** The billing settings; `pdf_engine` = the PDF engine of this installation (read only; null or absent from an older server). */
export type BillingSettings = Pick<Wire.EnergyBillingSettings, 'revision' | 'default_price_mode' | 'payment_terms' | 'business' | 'numbering' | 'auto' | 'catch_up' | 'silent' | 'logo'> & {
  pdf_engine?: PdfEngine | null;
  /** RESIDENT-BILLS-UI-2800: absent from an older server */
  how_to_pay?: HowToPay;
  /** PAY-DETAILS-CONFIRM-2800: absent from an older server */
  pay_confirm?: PayConfirm;
  /** BILL-PAPER-HOW-TO-PAY-2800: absent from an older server */
  pay_on_paper?: boolean;
  /** BILL-CORRECTION-PAID-2810: absent from an older server */
  paid_correction_to_pay?: boolean;
  /** ELEC-PART-MEASURED-HOLD-2830: absent from an older server */
  part_measured?: Wire.EnergyPartMeasuredSettings;
  /** BILL-CREDIT-NEXT-2830: absent from an older server */
  overpaid?: Overpaid;
  /** WATER-OPENING-READING-2830: absent from an older server */
  explain_unused_reading?: boolean;
};
export type Overpaid = Wire.EnergyBillingSettings['overpaid'];
/** How a resident pays a bill, as the management wrote it (an empty field is not shown), and who changed it last and when (null: nobody yet). */
export type HowToPay = Wire.EnergyHowToPay;
/** What a change of the bank account, the payment link, the free words or the fixed note takes: a question; a question, and the main administrator is told; nothing, it is only logged. */
export type PayConfirm = Wire.EnergyBillingSettings['pay_confirm'];
/** One detail of where to pay, as it is and as it will be saved. */
export interface PayMove {
  /** `footer_note`: the fixed note at the foot of a bill (BILL-NOTE-OK-2810), of the business details */
  field: 'payee' | 'bank' | 'branch' | 'account' | 'link' | 'text' | 'footer_note';
  from: string;
  to: string;
}
/** `crash_fallbacks` (EL8, 2.0.1+) is absent on older servers. */
type PdfEngine = Omit<Wire.EnergyPdfEngine, 'crash_fallbacks'> & { crash_fallbacks?: number };
export type SettingsPatch = Partial<Pick<BillingSettings, 'default_price_mode' | 'payment_terms'>> & {
  /** the fields that were changed; the others stay */
  business?: Partial<BillingSettings['business']>;
  /** each of them alone: `hold_climb` is saved from its own card */
  auto?: Partial<BillingSettings['auto']>;
  catch_up?: Partial<BillingSettings['catch_up']>;
  part_measured?: BillingSettings['part_measured'];
  silent?: BillingSettings['silent'];
  how_to_pay?: Omit<HowToPay, 'updated_at' | 'updated_by'>;
  pay_confirm?: PayConfirm;
  pay_on_paper?: boolean;
  paid_correction_to_pay?: boolean;
  overpaid?: Overpaid;
  explain_unused_reading?: boolean;
  /** `confirm` of the question (electricity/how-to-pay.ts `payAsk`): the change that was shown is confirmed */
  pay_confirmed?: string;
};

type FormulaCheckWire = Wire.EnergyFormulaCheck;
/** The editor's live check: each meter's consumption on the last full period and the account result. */
export interface FormulaPreview {
  ok: boolean;
  errors: string[];
  warnings: string[];
  period_from: string;
  period_to: string;
  rows: { meter_id: string; name: string; kwh: number }[];
  result_kwh: number | null;
  negative: boolean;
}

// ------------------------------------------------------------------------------------------------ view models

/** A meter of the wizard and the formula editor: the meters module's model (src/api/electricity-meters.ts) plus the consumption of the last full
 * period for the editor's chips (null = not known; the formula check endpoint gives the numbers of the preview). */
export interface ElecMeter extends Meter {
  last_period_kwh: number | null;
}

export interface AccountRow {
  account: Account;
  kwh: number | null;
  amount?: string;
  stale: boolean;
  /** BILL-FAIL-SHOWN-2820: how the group stands did not load: nothing is known of it, and it is not called well. */
  failed?: boolean;
}
interface StatusRow {
  meter_id: string;
  name: string;
  stale: boolean;
  start: number | null;
  end: number | null;
  kwh: number;
  factor: string;
  part: number;
}
/** The status screen's model. `period` null = no period yet; `kwh` (and the forecast / average) null = not computed (no period, or `error`:
 * the server's code why the period could not be computed); `next` null = no next period; `customer` = the full customer card (null when not
 * readable or the account has none). */
export interface AccountStatus {
  account: Account;
  period: { from: string; to: string; day: number; days: number } | null;
  kwh: number | null;
  forecast_kwh: number | null;
  avg_per_day: number | null;
  error?: string;
  amount_so_far?: string;
  rows: StatusRow[];
  stale: { meter: string; since: string } | null;
  /** I18N-SYSNOTES-2631: `text` is the note in the reader's language (absent from an older server: show `text_he`) */
  notes: { code: string; text_he: string; text?: string }[];
  /** DATA-RULES-2-2550: days that should be on a bill and are on none (`to` inclusive), oldest first. */
  gaps: Wire.EnergyBillingGap[];
  /** BILL-DRAFT-CLEANUP-2800: days that get no bill by decision; empty for a reader who may not see bills. */
  given_up: Wire.EnergyDaysGivenUp[];
  next: { from: string; to: string; number: string; draft_on: string } | null;
  customer: Customer | null;
  price?: { tariff: string; ex_vat: string; inc_vat: string; vat: string };
}
/** GET /energy/accounts/{aid}/history?past=N: the ENDED regular periods, oldest first (the last one is the latest ended period); `kwh` null = no
 * data (never invented), `to` inclusive, the bill's `total` only for energy.bills holders. */
export type HistoryPeriodWire = Omit<Wire.EnergyHistoryPeriod, 'bill'> & { bill: BillSummary | null };
/** `comparison`: snapshot.history's shape, for the latest ended period (read only when there is one). */
export type AccountHistoryWire = { periods: HistoryPeriodWire[]; comparison: BillHistory };
export interface HistoryRow {
  label: string;
  from: string;
  to: string;
  /** null = no data for the period (shown as such, never as zero) */
  kwh: number | null;
  status: 'measured' | 'partial' | 'missing';
  source: 'bill' | 'readings' | null;
  /** against the period just before, when both have data */
  change_pct: number | null;
  /** the issued bill's total (energy.bills only); a period without a bill has none */
  amount?: string;
  bill: BillSummary | null;
}
export interface AccountHistory {
  rows: HistoryRow[];
  comparison: BillHistory;
}
export interface BillEvent {
  at: string;
  text: string;
  action?: string;
}

// ------------------------------------------------------------------------------------------------ demo control
// Who may do what: src/electricity/access.ts (energyAccess, the one source of the energy permissions; it reads `persona` below in demo mode).

/** Demo personas for the specs and design review (`localStorage['sw.demo.electricity']`, JSON). */
export interface DemoControl {
  persona?: 'full' | 'view' | 'bills_only';
  empty?: boolean;
  /** make one list fail: accounts | bills | customers | settings */
  fail?: string;
  /** BILL-FAIL-SHOWN-2820: in how many accounts the automatic bill was not made; and the account whose status does not load */
  not_made?: number;
  /** BILL-DAYS-NOT-BILLED-2820: how many groups have days on no bill; months from before the group a1 was made */
  unbilled?: number;
  days_lost?: 'before';
  status_fail?: string;
  /** every issued bill's PDF failed last time (pdf.state = failed) until "create the PDF again" succeeds */
  pdf_failed?: boolean;
  /** every PDF request fails with this code (pdf_render_failed | pdf_timeout | pdf_page_limit | pdf_too_large | pdf_unavailable; the last also makes
   * every bill's pdf.state "unavailable") */
  pdf_error?: string;
  /** the next bill creation fails with this code: formula_negative | tariff_missing | vat_missing | period_overlap */
  create_error?: string;
  /** artificial delay in ms (loading states) */
  latency?: number;
  /** EL5: the shared-areas account bills on a time-of-use tariff (band lines, the daily table) */
  tou?: boolean;
  /** BILL-start-reading: the draft shows a meter that began reporting inside the period and one without an opening reading */
  opening?: boolean;
  /** METERS-RATIO-2790: the first meter of the draft has a transformer ratio of 40, corrected inside the period from 1 on the second one */
  ratio?: boolean;
  /** BILL-SAME-DAYS-WARN-2800: what is said before the draft b101 is issued (`race`: only once it is issued) */
  sameDays?: 'one' | 'many' | 'multiplied' | 'race' | 'readings' | 'caughtUp' | 'caughtUpBoth' | 'caughtUpTold' | 'caughtUpHidden' | 'stoodStill' | 'both' | 'unchecked' | 'lowLimit' | 'silent' | 'silentTold' | 'openedLate' | 'small' | 'previous' | 'quiet' | 'midnight' | 'midnightHidden' | 'midnightWorst' | 'climb' | 'climbSent' | 'payment' | 'part';
  /** WATER-BILLS-200-2820: this many older bills, one for every month before those of the demo */
  history?: number;
  /** BILL-NO-PAY-DETAILS-2830: nobody wrote how to pay */
  payMissing?: boolean;
}
export function demoControl(): DemoControl {
  try {
    return JSON.parse(localStorage.getItem('sw.demo.electricity') || '{}') as DemoControl;
  } catch {
    return {};
  }
}

// ------------------------------------------------------------------------------------------------ the backend contract

/** Everything the screens call. `rest` talks to the server (wire -> view models); `mockBackend` is the in-memory twin. */
export interface ElecBackend {
  /** kWh of the last full period per meter id, for the formula editor's chips (the server has no such read: an empty map). */
  lastPeriodKwh(ids: string[]): Promise<Record<string, number>>;
  listAccounts(): Promise<AccountRow[]>;
  getAccount(id: string): Promise<Account>;
  accountStatus(id: string): Promise<AccountStatus>;
  /** `past`: how many ended periods (1-24) */
  accountHistory(id: string, past: number): Promise<AccountHistory>;
  createAccount(body: AccountBody, afterSave: 'draft' | 'none'): Promise<{ account: Account; bill: BillSummary | null; billError: string }>;
  updateAccount(id: string, revision: number, body: Partial<AccountBody>): Promise<Account>;
  checkFormula(ast: FormulaAst): Promise<FormulaPreview>;
  nextCustomerNumber(): Promise<string>;
  listCustomers(q?: string): Promise<Customer[]>;
  getCustomer(id: string): Promise<Customer>;
  createCustomer(body: CustomerBody): Promise<Customer>;
  updateCustomer(id: string, revision: number, body: Partial<CustomerBody>): Promise<Customer>;
  deleteCustomer(id: string, revision: number): Promise<void>;
  listTariffs(): Promise<Tariff[]>;
  /** a fixed tariff (price) or, with `definition`, a time-of-use tariff */
  createTariff(body: TariffVersionBody): Promise<Tariff>;
  addTariffVersion(id: string, body: TariffVersionBody): Promise<Tariff>;
  /** FIX-UTIL-A-2570 (CU2-08): a rename alone - the price versions are not touched */
  renameTariff(id: string, name: string): Promise<Tariff>;
  /** EL5: the time-of-use templates (empty prices) */
  touTemplates(): Promise<TouTemplate[]>;
  /** EL5: validate a definition without saving (the day grid also when only prices are missing) */
  checkTou(definition: TouDefinition): Promise<TouCheck>;
  /** EL5: the special days of a year */
  getCalendar(year: number): Promise<CalendarYear>;
  setCalendarDay(date: string, kind: CalendarDay['kind'], name_he: string, revision: number): Promise<CalendarYear>;
  removeCalendarDay(date: string, revision: number): Promise<CalendarYear>;
  setCalendarGenerator(generator: CalendarYear['generator'], revision: number, year: number): Promise<CalendarYear>;
  /** A correction of one price version (or a new price on the date of an existing one). `confirm: false` only returns the plan. */
  correctTariffVersion(id: string, body: TariffVersionBody, opts: { replaceId: string | null; base: TariffVersion | null; confirm: boolean }): Promise<{ applied: boolean; plan: TariffVersionPlan | null }>;
  getVat(): Promise<VatRates>;
  addVat(rate_percent: string, effective_from: string): Promise<VatRates>;
  /** UTIL-FOLLOWUPS-2580 (review CU2-28 b): delete a rate no numbered bill used (`used` false); 409 `tariff_in_use` otherwise */
  deleteVat(id: string): Promise<VatRates>;
  listBills(q?: BillsQuery): Promise<BillList>;
  /** BILL-FAIL-SHOWN-2820: the groups of meters whose automatic bill was not made, and why. */
  billsNotMade(): Promise<Wire.BillsNotMade>;
  getBill(id: string): Promise<Bill>;
  billEvents(id: string): Promise<BillEvent[]>;
  createBill(accountId: string, period: PeriodChoice): Promise<Bill>;
  giveDaysUp(accountId: string, days: { from: string; to: string }, reason: string): Promise<Wire.EnergyMissingDays>;
  takeDaysBack(accountId: string, days: { from: string; to: string }): Promise<Wire.EnergyMissingDays>;
  recalcBill(b: BillSummary): Promise<Bill>;
  deleteDraft(b: BillSummary): Promise<void>;
  /** BILL-SAME-DAYS-WARN-2800: what is said before this draft is issued */
  beforeIssue(id: string): Promise<Wire.EnergyBeforeIssue>;
  /** BILL-JUMP-REMOVE-2800: a false jump of a meter is taken off the draft, or put back (`amount` null); `previewJump` writes nothing */
  changeJump(b: BillSummary, c: JumpChange): Promise<Bill>;
  previewJump(b: BillSummary, c: JumpChange): Promise<Wire.EnergyJumpPreview>;
  /** `seen`: the revision of what the person saw; 409 `issue_needs_confirmation` with the list when there is something else */
  issueBill(b: BillSummary, seen?: string, reason?: string): Promise<Bill>;
  markSent(id: string, body: SentBody): Promise<Bill>;
  markPaid(id: string, body: PaidBody): Promise<Bill>;
  /** BILL-PAID-AMOUNT-2830: `payment` null is the mark that has no sum */
  takePaymentBack(id: string, payment: string | null, body: TakeBackBody): Promise<Bill>;
  correctBill(id: string): Promise<Bill>;
  voidBill(id: string, reason: string): Promise<Bill>;
  /** fetches the PDF, the bill itself or (`en`) its English translation; rejects with a PdfErrorCode: 503 pdf_render_failed / pdf_timeout (retryable), 422 pdf_page_limit / pdf_too_large, 503 pdf_unavailable */
  fetchPdf(id: string, lang?: BillPdfLang): Promise<Blob>;
  getSettings(): Promise<BillingSettings>;
  saveSettings(revision: number, body: SettingsPatch): Promise<BillingSettings>;
  uploadLogo(file: File): Promise<void>;
  removeLogo(): Promise<void>;
  logoUrl(sha: string): string;
}

const E = 'energy/';
const qs = (o: Record<string, string | number | undefined>): string => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};
const uid = (): string => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
/** The value of a version on the wire: a time-of-use definition, or the flat price. */
const valueOf = (b: TariffVersionBody): Record<string, unknown> => (b.definition ? { definition: b.definition } : { price: b.price });
const num = (s: string | number | null | undefined): number => (s === null || s === undefined || s === '' ? 0 : Number(s));

/** Derives the status screen's model from the wire answers (shared by the REST adapter and the mock). */
export function buildStatus(account: Account, w: AccountStatusWire, ctx: { today: string; customer: Customer | null; tariffs?: Tariff[]; vat?: VatRates | null }): AccountStatus {
  const p = w.period;
  const days = p ? daysInclusive(p.from, p.to) : 0;
  const day = p ? Math.min(days, Math.max(1, daysInclusive(p.from, ctx.today))) : 0;
  const kwh = w.kwh_so_far === null ? null : num(w.kwh_so_far);
  const coef = coefficients(account.formula.ast);
  const rows: StatusRow[] = w.meters.map((m) => ({
    meter_id: m.meter_id,
    name: m.name,
    stale: !m.reporting,
    start: m.start_reading_kwh !== undefined ? num(m.start_reading_kwh) : null,
    end: m.end_reading_kwh !== undefined ? num(m.end_reading_kwh) : null,
    kwh: num(m.kwh),
    factor: factorLabel(coef[m.meter_id] ?? 1),
    part: r2(num(m.kwh) * (coef[m.meter_id] ?? 1)),
  }));
  const stale = w.meters.find((m) => !m.reporting);
  const nf = account.next_period;
  const t = ctx.tariffs?.find((x) => x.id === account.tariff.id);
  const cur = t?.current;
  const rate = ctx.vat?.current ? Number(ctx.vat.current.rate_percent) : null;
  const out: AccountStatus = {
    account,
    period: p ? { from: p.from, to: p.to, day, days } : null,
    kwh,
    forecast_kwh: kwh === null || !day ? null : r2((kwh / day) * days),
    avg_per_day: kwh === null || !day ? null : r2(kwh / day),
    rows,
    stale: stale ? { meter: stale.name, since: stale.last_report_at ? stale.last_report_at.slice(11, 16) : '' } : null,
    notes: w.notes,
    gaps: w.billing_gaps ?? [],
    given_up: w.days_given_up ?? [],
    next: nf ? { from: nf.from, to: nf.to, number: billNumber(nf.to, account.customer?.customer_number ?? '', ''), draft_on: addDays(nf.to, 1) } : null,
    customer: ctx.customer,
  };
  if (w.error_code !== undefined) out.error = ERROR_TEXT[w.error_code] ?? tr('לא ניתן לחשב את הצריכה בתקופה.');
  if (w.amount_so_far !== undefined) out.amount_so_far = w.amount_so_far;
  if (cur && cur.price !== null && !cur.definition && rate !== null) {
    const v = Number(cur.price);
    out.price = { tariff: t!.name, ex_vat: (cur.price_mode === 'ex_vat' ? v : v / (1 + rate / 100)).toFixed(4), inc_vat: (cur.price_mode === 'inc_vat' ? v : v * (1 + rate / 100)).toFixed(4), vat: String(rate) };
  }
  return out;
}

/** Hebrew line of the bill log for a server event. */
export function eventText(e: Pick<BillEventWire, 'at' | 'action' | 'details'> & { actor?: Pick<BillEventWire['actor'], 'kind'> & Partial<BillEventWire['actor']> }): string {
  const d = e.details ?? {};
  const money = paymentEventText(e);
  if (money) return money;
  const how = { email: tr('בדוא״ל'), hand: tr('במסירה ידנית'), other: tr('באופן אחר') } as Record<string, string>;
  switch (e.action) {
    case 'draft':
      return e.actor?.kind === 'system' ? tr('טיוטה נוצרה אוטומטית') : tr('טיוטה נוצרה');
    case 'auto_draft':
      return tr('טיוטה נוצרה אוטומטית');
    case 'recalculate':
      return tr('חושב מחדש');
    case 'issue':
    case 'auto_issue':
      return d.replaces ? tr('הונפק, מחליף את {replaces}', { replaces: String(d.replaces) }) : tr('הונפק');
    case 'issue_confirmed': {
      const bills = (d.bills as { number: string }[] | undefined) ?? [];
      const numbers = bills.map((b) => b.number || tr('חשבון שאינו בהרשאה שלך')).join(', ');
      const p = { numbers, name: e.actor?.display_name ?? '' };
      const paid = ((d.payments as { number: string }[] | undefined) ?? []).map((x) => x.number).join(', ');
      if (paid && !numbers && !(d.readings as unknown[] | undefined)?.length) return tr('הונפק אחרי אישור על תשלום שכבר סומן ({numbers}), {name}', { ...p, numbers: paid });
      const why = (d.reason ? tr('. הסיבה: {reason}', { reason: String(d.reason) }) : '') + (paid ? tr('. אושר גם תשלום שכבר סומן ({numbers})', { numbers: paid }) : '');
      if (!numbers && onlySilent(d.readings as { kind?: string }[] | undefined)) return tr('הונפק אחרי אישור שמונה שמוחסר בו לא דיווח, {name}', p) + why;
      if (!numbers) return tr('הונפק אחרי אישור על קריאה חריגה של מונה, {name}', p) + why;
      return (d.readings as unknown[] | undefined)?.length ? tr('הונפק אחרי אישור על ימים שכבר חויבו ({numbers}) ועל קריאה חריגה של מונה, {name}', p) + why : tr('הונפק אחרי אישור על ימים שכבר חויבו ({numbers}), {name}', p) + why;
    }
    case 'readings_unchecked':
      return tr('הימים עד {date} לא נבדקו לקריאות חריגות, כי הקריאות כבר נמחקו', { date: fmtDate(String(d.until ?? '')) });
    case 'reading_waits':
      if (silentWaits(d.why as string[] | undefined)) return silentWaits(d.why as string[]);
      return (d.why as string[] | undefined)?.length ? tr('בתקופה יש קריאה חריגה של מונה, לאישור') : tr('אין יותר קריאה חריגה שמחכה לאישור');
    case 'jump_removed':
    case 'jump_restored': {
      const p = { n: String(d.kwh ?? ''), meter: String(d.meter ?? ''), jump: String(d.jump ?? ''), name: e.actor?.display_name ?? '' };
      if (d.rescaled) return tr('תוקן היחס או הכיול של המונה {meter}, ולכן גם מה שהורד בגלל הקפיצה: עכשיו {n} קוט״ש', p);
      if (d.returned) return e.action === 'jump_removed' ? tr('המונה {meter} חזר לרמה שלו, וחלק מהקפיצה כבר קוזז. עכשיו יורדים {n} קוט״ש', p) : tr('המונה {meter} חזר לרמה שלו, והקפיצה כבר קוזזה. לכן בוטלה ההורדה של {n} קוט״ש', p);
      const said = e.action === 'jump_removed' ? tr('הורדו {n} קוט״ש מהמונה {meter}, קפיצה של {jump}, {name}', p) : tr('הקפיצה של המונה {meter} הוחזרה לחשבון, {n} קוט״ש, {name}', p);
      return said + (d.from_bill ? tr(', כמו בחשבון {no}', { no: String(d.from_bill) }) : d.reason ? tr('. הסיבה: {reason}', { reason: String(d.reason) }) : '');
    }
    case 'climb_told':
      return climbToldText(d, 'energy');
    case 'auto_held':
      return tr('ההפקה האוטומטית השאירה טיוטה, לאישור');
    case 'sent':
      return tr('סומן כנשלח {v}', { v: how[String(d.how)] ?? '' }).trim();
    case 'paid':
      return d.reference ? tr('סומן כשולם, אסמכתה {reference}', { reference: String(d.reference) }) : tr('סומן כשולם');
    case 'resident_reported':
      return tr('הדייר דיווח ששילם');
    case 'resident_report_declined':
      return tr('דיווח הדייר נדחה');
    case 'correct':
      return tr('נוצרה טיוטה מתוקנת');
    case 'void': {
      const paid = ((d.payments as { number: string }[] | undefined) ?? []).map((x) => x.number).join(', ');
      return (d.reason ? tr('בוטל: {reason}', { reason: String(d.reason) }) : tr('בוטל')) + (paid ? tr('. הוא תיקן חשבון שסומן כשולם ({numbers})', { numbers: paid }) : '');
    }
    case 'pdf':
      return tr('קובץ ה-PDF נוצר');
    case 'pdf_failed':
      return tr('הפקת ה-PDF נכשלה');
    default:
      return e.action;
  }
}

/** A period's label: the month for a period of one calendar month, the dates otherwise. */
function periodRowLabel(from: string, to: string): string {
  return wholeMonth(from, to) ? monthShort(to) : fmtRange(from, to);
}

/** The account page's history model from the history answer (shared by the REST adapter and the mock): one row per ended period, a period with
 * no data stays a row with kWh null (never zero), the change against the period just before when both have data, the amount only from a bill. */
export function buildHistory(w: AccountHistoryWire): AccountHistory {
  const rows = w.periods.map((p, i): HistoryRow => {
    const kwh = p.kwh === null ? null : num(p.kwh);
    const before = i ? w.periods[i - 1].kwh : null;
    const prev = before === null ? null : num(before);
    const row: HistoryRow = { label: periodRowLabel(p.from, p.to), from: p.from, to: p.to, kwh, status: kwh === null ? 'missing' : p.status, source: p.source, change_pct: kwh !== null && prev ? ((kwh - prev) / prev) * 100 : null, bill: p.bill };
    if (p.bill && p.bill.total !== undefined && p.bill.total !== '') row.amount = p.bill.total;
    return row;
  });
  return { rows, comparison: w.comparison };
}

/** The registered meters for the wizard and the formula editor: read through the meters client (electricity-meters.ts), the last-period kWh added. */
export async function elecMeters(): Promise<ElecMeter[]> {
  const list = await listMeters();
  const last = await elec().lastPeriodKwh(list.map((m) => m.id)).catch(() => ({}) as Record<string, number>);
  return list.map((m) => ({ ...m, last_period_kwh: last[m.id] ?? null }));
}

const NAMED: Omit<ElecMeter, 'id' | 'name'> = {
  area_id: null, area_name: null, device_id: null, device_name: null, entity_name: null, floor_id: null, floor_name: null, status: 'reporting', reading_kwh: null, last_report_at: null,
  today_kwh: null, month_kwh: null, accounts: [], accounts_count: null, revision: 0, last_period_kwh: null,
};
/** CUSTOMER-ROLE-2800: the same two lists for whoever keeps accounts and has neither the meters' screens nor the prices: names alone. */
export async function elecChoices(): Promise<{ meters: ElecMeter[]; tariffs: Tariff[] }> {
  const { meters, tariffs } = await accountChoices('electricity');
  return { meters: meters.map((m) => ({ ...NAMED, ...m })), tariffs: tariffs.map((t) => ({ ...t, currency: 'ILS', kind: 'fixed', versions: [], current: null, used_by: 0 })) };
}

const rest: ElecBackend = {
  lastPeriodKwh: async () => ({}),
  listAccounts: async () => {
    const r = await get<{ items: Account[] }>(`${E}accounts`);
    const rows = await Promise.all(
      r.items.map(async (account): Promise<AccountRow> => {
        try {
          const st = await get<AccountStatusWire>(`${E}accounts/${account.id}/status`);
          const row: AccountRow = { account, kwh: st.kwh_so_far === null ? null : num(st.kwh_so_far), stale: st.meters.some((m) => !m.reporting) };
          if (st.amount_so_far !== undefined) row.amount = st.amount_so_far;
          return row;
        } catch {
          return { account, kwh: null, stale: false, failed: true };
        }
      }),
    );
    return rows;
  },
  getAccount: (id) => get<Account>(`${E}accounts/${id}`),
  accountStatus: async (id) => {
    const [account, w] = await Promise.all([get<Account>(`${E}accounts/${id}`), get<AccountStatusWire>(`${E}accounts/${id}/status`)]);
    const money = w.amount_so_far !== undefined;
    const prices = canAnywhere('energy.bills') || canAnywhere('energy.manage'); // CUSTOMER-ROLE-2800: amounts without the tariffs
    const [customer, tariffs, vat] = await Promise.all([
      account.customer ? get<Customer>(`${E}customers/${account.customer.id}`).catch(() => null) : Promise.resolve(null),
      money && prices ? get<{ items: Tariff[] }>(`${E}tariffs`).then((x) => x.items).catch(() => undefined) : Promise.resolve(undefined),
      money && prices ? get<VatRates>(`${E}vat-rates`).catch(() => null) : Promise.resolve(null),
    ]);
    return buildStatus(account, w, { today: new Date().toISOString().slice(0, 10), customer, tariffs, vat });
  },
  // kWh per ended period from the server: an issued bill of exactly that period, else the readings with the account formula, else null (no data)
  accountHistory: async (id, past) => buildHistory(await get<AccountHistoryWire>(`${E}accounts/${id}/history${qs({ past: Math.max(1, Math.min(24, Math.round(past))) })}`)),
  createAccount: async (body, afterSave) => {
    const account = await post<Account>(`${E}accounts`, body);
    let bill: BillSummary | null = null;
    let billError = '';
    if (afterSave === 'draft') {
      try {
        bill = await post<Bill>(`${E}accounts/${account.id}/bills`, { client_request_id: uid() });
      } catch (e) {
        billError = elecErrorText(e);
      }
    }
    return { account, bill, billError };
  },
  updateAccount: (id, revision, body) => patch<Account>(`${E}accounts/${id}`, { base_revision: revision, ...body }),
  checkFormula: async (ast) => {
    const w = await post<FormulaCheckWire>(`${E}formula/check`, { formula: { ast } });
    return {
      ok: w.ok && !(w.preview?.negative ?? false),
      errors: w.errors.map((e) => e.message),
      warnings: w.warnings.map((e) => e.message),
      period_from: w.preview?.period.from ?? '',
      period_to: w.preview?.period.to ?? '',
      rows: (w.preview?.meters ?? []).map((m) => ({ meter_id: m.meter_id, name: m.name, kwh: num(m.kwh) })),
      result_kwh: w.preview ? num(w.preview.result_kwh) : null,
      negative: w.preview?.negative ?? false,
    };
  },
  nextCustomerNumber: async () => (await get<{ customer_number: string }>(`${E}customers/next-number`)).customer_number,
  listCustomers: (q) => everyPage((o) => get<{ items: Customer[]; next: string | null }>(`${E}customers${qs({ q, ...o })}`)),
  getCustomer: (id) => get<Customer>(`${E}customers/${id}`),
  createCustomer: (body) => post<Customer>(`${E}customers`, body),
  updateCustomer: (id, revision, body) => patch<Customer>(`${E}customers/${id}`, { base_revision: revision, ...body }),
  deleteCustomer: (id, revision) => del(`${E}customers/${id}${qs({ base_revision: revision })}`),
  listTariffs: async () => (await get<{ items: Tariff[] }>(`${E}tariffs`)).items,
  createTariff: (b) =>
    post<Tariff>(`${E}tariffs`, b.definition
      ? { name: b.name, kind: 'tou', definition: b.definition, price_mode: b.price_mode, effective_from: b.effective_from }
      : { name: b.name, price: b.price, price_mode: b.price_mode, effective_from: b.effective_from }),
  // FIX-UTIL-A-2570 (CU2-08): the new name travels IN the version request (one transaction on the server; nothing renamed by a preview
  // or before a refusal) - no separate rename first
  addTariffVersion: (id, b) => post<Tariff>(`${E}tariffs/${id}/versions`, { effective_from: b.effective_from, ...valueOf(b), price_mode: b.price_mode, name: b.name.trim() }),
  renameTariff: (id, name) => patch<Tariff>(`${E}tariffs/${id}`, { name: name.trim() }),
  correctTariffVersion: async (id, b, o) => {
    const r = await post<{ applied?: boolean; plan?: TariffVersionPlan }>(`${E}tariffs/${id}/versions`, {
      name: b.name.trim(),
      effective_from: b.effective_from,
      ...valueOf(b),
      price_mode: b.price_mode,
      confirm: o.confirm,
      ...(o.replaceId ? { replace_version_id: o.replaceId } : {}),
      ...(o.base
        ? { base: o.base.definition ? { effective_from: o.base.effective_from, definition_sha256: o.base.definition_sha256, price_mode: o.base.price_mode } : { effective_from: o.base.effective_from, price: o.base.price, price_mode: o.base.price_mode } }
        : {}),
    });
    return { applied: r.applied !== false, plan: r.plan ?? null };
  },
  touTemplates: async () => (await get<{ items: TouTemplate[] }>(`${E}tou/templates`)).items,
  checkTou: (definition) => post<TouCheck>(`${E}tou/check`, { definition }),
  getCalendar: (year) => get<CalendarYear>(`${E}calendar${qs({ year })}`),
  setCalendarDay: (date, kind, name_he, revision) => put<CalendarYear>(`${E}calendar/days/${date}`, { kind, name_he, base_revision: revision }),
  removeCalendarDay: (date, revision) => api<CalendarYear>(`${E}calendar/days/${date}${qs({ base_revision: revision })}`, { method: 'DELETE' }),
  setCalendarGenerator: (generator, revision, year) => put<CalendarYear>(`${E}calendar/settings${qs({ year })}`, { generator, base_revision: revision }),
  getVat: () => get<VatRates>(`${E}vat-rates`),
  addVat: async (rate_percent, effective_from) => {
    await post(`${E}vat-rates`, { effective_from, rate_percent });
    return get<VatRates>(`${E}vat-rates`);
  },
  deleteVat: async (id) => {
    await api(`${E}vat-rates/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return get<VatRates>(`${E}vat-rates`);
  },
  billsNotMade: () => get<Wire.BillsNotMade>(`${E}bills/not-made`),
  listBills: (q = {}) => get<BillList>(`${E}bills${qs({ limit: 500, ...q })}`),
  getBill: (id) => get<Bill>(`${E}bills/${id}`),
  billEvents: async (id) => (await get<{ items: BillEventWire[] }>(`${E}bills/${id}/events`)).items.map((e) => ({ at: e.at, text: eventText(e), action: e.action })),
  createBill: (accountId, period) => post<Bill>(`${E}accounts/${accountId}/bills`, { ...(period.kind === 'range' ? { period: { from: period.from, to: period.to } } : {}), client_request_id: uid() }),
  recalcBill: (b) => post<Bill>(`${E}bills/${b.id}/recalculate`, { row_version: b.row_version }),
  deleteDraft: (b) => del(`${E}bills/${b.id}${qs({ row_version: b.row_version })}`),
  beforeIssue: (id) => get(`${E}bills/${id}/before-issue`),
  changeJump: (b, c) => post<Bill>(`${E}bills/${b.id}/jumps`, { row_version: b.row_version, ...c }),
  previewJump: (b, c) => post(`${E}bills/${b.id}/jumps/preview`, { row_version: b.row_version, ...c }),
  issueBill: (b, seen, reason) => post<Bill>(`${E}bills/${b.id}/issue`, { row_version: b.row_version, client_request_id: uid(), seen, reason }),
  markSent: (id, body) => post<Bill>(`${E}bills/${id}/sent`, body),
  markPaid: (id, body) => post<Bill>(`${E}bills/${id}/paid`, body),
  takePaymentBack: (id, payment, body) => post<Bill>(payment === null ? `${E}bills/${id}/paid/cancel` : `${E}bills/${id}/payments/${payment}/cancel`, body),
  giveDaysUp: (accountId, days, reason) => post<Wire.EnergyMissingDays>(`${E}accounts/${accountId}/days-without-bill`, { from: days.from, to: days.to, reason }),
  takeDaysBack: (accountId, days) => api<Wire.EnergyMissingDays>(`${E}accounts/${accountId}/days-without-bill${qs({ from: days.from, to: days.to })}`, { method: 'DELETE' }),
  correctBill: (id) => post<Bill>(`${E}bills/${id}/correct`, { client_request_id: uid() }),
  voidBill: (id, reason) => post<Bill>(`${E}bills/${id}/void`, { reason }),
  fetchPdf: async (id, lang) => {
    try {
      return (await apiBlob(`${E}bills/${id}/pdf${pdfQuery(lang)}`)).blob;
    } catch (err) {
      // the PDF's own retry rule (a render still running / failed once), whatever the body says
      if (err instanceof ApiError) throw new ApiError(err.status, { ...err.body, retryable: PDF_RETRYABLE.includes(err.body.code), correlation_id: '', details: {} });
      throw err;
    }
  },
  getSettings: () => get<BillingSettings>(`${E}billing-settings`),
  saveSettings: (revision, body) => put<BillingSettings>(`${E}billing-settings`, { base_revision: revision, ...body }),
  uploadLogo: async (file) => {
    await api(`${E}billing-settings/logo`, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
  },
  removeLogo: () => del(`${E}billing-settings/logo`),
  logoUrl: (sha) => apiUrl(`${E}billing-settings/logo`) + (sha ? `?v=${sha.slice(0, 12)}` : ""),
};

/** Today's local date: the fixed demo date in demo mode (specs), the browser's date with a server. */
/** An id for one press that writes money. */
export const newId = uid;
export function elecToday(): string {
  return isApi() ? new Date().toLocaleDateString('sv-SE') : MOCK_TODAY;
}

/** The backend in force: REST with a server, the mock store without one. */
export function elec(): ElecBackend {
  return isApi() ? rest : mockBackend;
}

export function elecErrorText(err: unknown): string {
  if (err instanceof ApiError) return err.body.user_message || ERROR_TEXT[err.body.code] || (err.status === 403 ? ERROR_TEXT.forbidden : tr('השרת דחה את הבקשה ({status})', { status: err.status }));
  if (err instanceof TypeError) return tr('אין חיבור לשרת.');
  return err instanceof Error ? err.message : String(err);
}
export const elecErrorCode = (err: unknown): string => (err instanceof ApiError ? err.body.code : '');
/** FE-LEAK-TEXTKEY-2435: the server (or the demo store) refused for lack of permission - read from the HTTP status and the
 * error code, never from the wording of the message. */
export const elecForbidden = (err: unknown): boolean => err instanceof ApiError && (err.status === 403 || err.body.code === 'forbidden');
/** FE-LEAK-TEXTKEY-2435: a refused new customer whose problem is the customer number (its error code, or the field the
 * server names in `details.fields`), so the wizard shows the message under that field and not under the name. */
export function elecCustomerNumberError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.body.code.startsWith('customer_number')) return true;
  return fieldsOf(err).includes('customer_number'); // ADR-019: `fields` as names, or the legacy map
}
/** The per-field messages of a 422 validation error: field name -> message. ADR-019 (ADR019-FAMILY678-2520): read through
 * `problemsOf` (canonical `problems` with a message; the legacy `fields` map); a problem without its own text (a refused tariff
 * definition or formula: the text is the error's message) is not a field message. */
export function elecFieldErrors(err: unknown): Record<string, string> {
  return Object.fromEntries(problemsOf(err).filter((p) => !!p.message).map((p) => [p.field, p.message as string]));
}


