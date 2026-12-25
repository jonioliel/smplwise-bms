/**
 * The form of a contact (contacts-directory.ts): what it holds of the row, what a save sends, and - LOST-EDITS-2820, components/shared-edit.ts - which of
 * it is one thing to a person when somebody else saved the same row meanwhile, in words. Plain logic.
 */
import type { EditFields, SharedEdit } from '../components/shared-edit';
import type { CostMode } from '../api/tickets-costs';
import type { Contact, ContactBody, ContactChannel, ContactKind, ContactLang } from '../api/tickets-s4';
import { xt } from '../i18n/access-external';
import { minorToInput } from './cost-model';
import { ct } from './cost-text';
import { tt, type TicketTextKey } from './text';
import { carriesMarker } from './vendor-marker';

/** The languages by their own names (the page and the messages of a contact speak it). */
// i18n-keep: the Hebrew language own name
export const LANG_NAMES: Record<ContactLang, string> = { he: 'עברית', en: 'English', ar: 'العربية', ru: 'Русский' };

export interface Draft {
  kind: ContactKind; display_name: string; company: string; vendor_id: string; phone: string; email: string; preferred_channel: ContactChannel;
  require_code: boolean; share_history: 'default' | 'on' | 'off'; lang: ContactLang; notes: string; active: boolean; departments: string[];
  cost_claim: CostMode | ''; vat_exempt: boolean; vat_default: 'included' | 'excluded'; labor_rate: string; rate_currency: string;
  /** TKNOTIFOTP: "verify the number with a code" for this row */
  phone_verify: boolean;
  /** VENDMARK-295: permanent vendor / technician (false = temporary) */
  permanent_vendor: boolean;
  /** what the row shows, masked or not: a number that is not shown whole can still be seen to have changed */
  phone_seen: string; email_seen: string;
}
export function draftOf(c: Contact | null, kind: ContactKind = 'person'): Draft {
  return {
    kind: c?.kind ?? kind, display_name: c?.display_name ?? '', company: c?.company ?? '', vendor_id: c?.vendor_id ?? '',
    phone: c?.phone_full ? c.phone ?? '' : '', email: c?.phone_full ? c.email ?? '' : '', preferred_channel: c?.preferred_channel ?? 'whatsapp',
    require_code: c?.require_code ?? false, share_history: c?.share_history === null || c?.share_history === undefined ? 'default' : c.share_history ? 'on' : 'off',
    lang: c?.lang ?? 'he', notes: c?.notes ?? '', active: c?.active ?? true, departments: [...(c?.departments ?? [])],
    cost_claim: c?.cost_claim ?? '', vat_exempt: c?.vat_exempt ?? false, vat_default: c?.vat_default ?? 'excluded',
    labor_rate: minorToInput(c?.labor_rate_minor), rate_currency: c?.rate_currency ?? 'ILS',
    phone_verify: c?.phone_verify ?? false,
    permanent_vendor: c?.permanent_vendor ?? false,
    phone_seen: c?.phone ?? '', email_seen: c?.email ?? '',
  };
}

/** The departments are one choice and not a list of members: none of them means every department. */
export const CONTACT_FIELDS = {
  kind: { of: ['kind'] }, display_name: { of: ['display_name'] }, company: { of: ['company'] }, vendor_id: { of: ['vendor_id'] },
  phone: { of: ['phone', 'phone_seen'] }, email: { of: ['email', 'email_seen'] }, preferred_channel: { of: ['preferred_channel'] },
  require_code: { of: ['require_code'] }, share_history: { of: ['share_history'] }, lang: { of: ['lang'] }, notes: { of: ['notes'] }, active: { of: ['active'] },
  departments: { of: ['departments'] }, cost_claim: { of: ['cost_claim'] }, vat_exempt: { of: ['vat_exempt'] }, vat_default: { of: ['vat_default'] },
  labor_rate: { of: ['labor_rate', 'rate_currency'] }, phone_verify: { of: ['phone_verify'] }, permanent_vendor: { of: ['permanent_vendor'] },
} as const satisfies EditFields<Draft, string>;
export type ContactField = keyof typeof CONTACT_FIELDS;
export type ContactEdit = SharedEdit<Draft, ContactField>;

/** What a save sends: everything of a new row, and of a row that is there only what was changed `before` it. */
export function contactBody(d: Draft, before: Draft, isNew: boolean): ContactBody {
  const out: ContactBody = {};
  if (isNew || d.kind !== before.kind) out.kind = d.kind;
  if (isNew || d.display_name.trim() !== before.display_name) out.display_name = d.display_name.trim();
  if (d.company.trim() !== before.company) out.company = d.company.trim();
  if (d.kind === 'person' && d.vendor_id !== before.vendor_id) out.vendor_id = d.vendor_id || null;
  // a masked number is never sent back: only what the editor typed replaces it
  if (d.phone.trim() !== before.phone) out.phone = d.phone.trim() || null;
  if (d.email.trim() !== before.email) out.email = d.email.trim() || null;
  if (d.preferred_channel !== before.preferred_channel) out.preferred_channel = d.preferred_channel;
  if (d.require_code !== before.require_code) out.require_code = d.require_code;
  if (d.phone_verify !== before.phone_verify) out.phone_verify = d.phone_verify;
  if (carriesMarker(d.kind) && d.permanent_vendor !== before.permanent_vendor) out.permanent_vendor = d.permanent_vendor;
  if (d.share_history !== before.share_history) out.share_history = d.share_history === 'default' ? null : d.share_history === 'on';
  if (d.lang !== before.lang) out.lang = d.lang;
  if (d.notes !== before.notes) out.notes = d.notes;
  if (d.active !== before.active) out.active = d.active;
  // slice 9 (11A.1 / 11A.2): the cost defaults; the rate and its currency travel together
  if (d.cost_claim !== before.cost_claim) out.cost_claim = d.cost_claim || null;
  if (d.vat_exempt !== before.vat_exempt) out.vat_exempt = d.vat_exempt;
  if (d.vat_default !== before.vat_default) out.vat_default = d.vat_default;
  if (d.labor_rate.trim() !== before.labor_rate || (d.labor_rate.trim() && d.rate_currency !== before.rate_currency)) {
    out.labor_rate = d.labor_rate.trim() || null;
    out.rate_currency = d.rate_currency;
  }
  if (JSON.stringify([...d.departments].sort()) !== JSON.stringify([...before.departments].sort())) out.departments = d.departments;
  return out;
}

export function contactLabel(f: ContactField): string {
  const names: Record<ContactField, () => string> = {
    kind: () => tt('ctColKind'), display_name: () => tt('ctName'), company: () => tt('ctCompany'), vendor_id: () => tt('ctVendor'), phone: () => tt('ctPhone'), email: () => tt('ctEmail'),
    preferred_channel: () => tt('ctChannel'), require_code: () => tt('ctRequireCode'), share_history: () => tt('ctHistory'), lang: () => tt('ctLang'), notes: () => tt('ctNotes'),
    active: () => tt('ctActive'), departments: () => tt('ctDepartments'), cost_claim: () => ct('ctCostClaim'), vat_exempt: () => ct('ctVatExempt'), vat_default: () => ct('ctVatDefault'),
    labor_rate: () => ct('ctRate'), phone_verify: () => tt('otpRowSwitch'), permanent_vendor: () => xt('vm_kind'),
  };
  return names[f]();
}

/** One field in words. `names`: of the vendor a person works for, and of a department. */
export function contactValue(f: ContactField, d: Draft, names: { vendor: (id: string) => string; department: (id: string) => string }): string {
  switch (f) {
    case 'kind': return tt(`ctKind_${d.kind}` as TicketTextKey);
    case 'vendor_id': return d.vendor_id ? names.vendor(d.vendor_id) : tt('ctVendorNone');
    case 'phone': return d.phone || d.phone_seen;
    case 'email': return d.email || d.email_seen;
    case 'preferred_channel': return tt(`ch_${d.preferred_channel}` as TicketTextKey);
    case 'share_history': return tt(`hist_${d.share_history}` as TicketTextKey);
    case 'lang': return LANG_NAMES[d.lang];
    case 'departments': return d.departments.length ? d.departments.map(names.department).join(', ') : tt('ctDepartmentsAll');
    case 'cost_claim': return d.cost_claim ? ct(`m_${d.cost_claim}` as 'm_required') : ct('ctCostClaimDefault');
    case 'vat_default': return d.vat_default === 'excluded' ? ct('amountsExcl') : ct('amountsIncl');
    case 'labor_rate': return d.labor_rate ? `${d.labor_rate} ${d.rate_currency}` : '';
    case 'permanent_vendor': return xt(d.permanent_vendor ? 'vm_permanent' : 'vm_temporary');
    case 'require_code': case 'active': case 'vat_exempt': case 'phone_verify': return d[f] ? tt('yes') : tt('no');
    default: return d[f];
  }
}
