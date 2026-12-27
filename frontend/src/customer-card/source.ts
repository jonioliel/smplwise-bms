/**
 * CUSTOMER-CARD-2780: the customer card's data as the server gives it (routers/customers.py, routers/customer_parts.py) -> what the card
 * draws (model.ts). No figure is worked out here: what is to pay and what was used are the server's.
 */
import type { CustomerBill, CustomerDue, CustomerParts } from '../api/generated/wire-customer-parts';
import type { CustomerCard, CustomerHolding } from '../api/generated/wire-customers';
import { tr } from '../i18n/msg/customer-card';
import { seesMeters } from './meters-access';
import type { Bill, CardPart, Contact, Customer, Holding, MonthUse } from './model';
import { sidesOf } from './model';
import { billHref, billsHref, inquiryHref, meterHref, residentHref } from './routes';
import { cardRoleText, placeText } from './words';

const holding = (h: CustomerHolding): Holding => {
  const at = [h.unit_id ? h.floor_name : '', h.building_name].filter(Boolean).join(', ');
  return {
    id: h.id, type: h.floor_id && !h.unit_id ? 'floor' : (h.kind ?? ''), place: h.unit_id ?? h.floor_id ?? '', what: placeText(h), where: at, from: h.starts_on ?? '', until: h.ends_on,
    ...(h.starts_time ? { fromTime: h.starts_time } : {}), ...(h.ends_time ? { untilTime: h.ends_time, ...(h.running ? {} : { left: true }) } : {}),
    ...(h.unit_id ? {} : { whole: true }), ...(h.unit_id && h.building_id ? { href: residentHref(h.building_id, h.unit_id) } : {}),
  };
};

const bill = (b: CustomerBill): Bill => ({
  id: b.id, utility: b.utility === 'water' ? 'water' : 'power', number: b.number, from: b.starts_on, to: b.ends_on, due: b.due_date ?? '', amount: Number(b.total),
  state: b.state === 'paid' || b.state === 'late' || b.state === 'corrected' ? b.state : 'open', href: billHref(b),
  ...(b.to_pay !== undefined ? { left: Number(b.to_pay) } : {}), ...(b.difference !== undefined ? { difference: Number(b.difference) } : {}),
  ...(b.refund_marked ? { refundMarked: Number(b.refund_marked) } : {}),
});

/** A charge of the building: read only, so it leads nowhere. */
const due = (d: CustomerDue): Bill => ({
  id: `due-${d.id}`, utility: 'house', number: '', from: d.due_date, to: d.due_date, due: d.due_date, amount: d.amount_minor / 100, title: d.title,
  state: d.state === 'paid' || d.state === 'exempt' ? 'paid' : d.state === 'late' ? 'late' : 'open',
  ...(d.state === 'reported' ? { said: tr('דווח כשולם') } : d.state === 'exempt' ? { said: tr('פטור') } : {}),
});

export function customerFrom(card: CustomerCard, parts: CustomerParts): Customer {
  const channel = new Map(parts.people.map((p) => [p.card_id, p.channel]));
  const without: CardPart[] = [];
  if (!parts.bills && !parts.dues) without.push('bills');
  if (!parts.bills && !parts.meters.length && !parts.use.power && !parts.use.water) without.push('use');
  if (!parts.inquiries) without.push('inquiries');
  const building = new Map(card.holdings.map((h) => [h.unit_id ?? '', h.building_id ?? '']));
  const last = (u: 'power' | 'water'): MonthUse[] => {
    const x = parts.use[u];
    return x ? [{ month: x.ends_on.slice(0, 7), value: Number(x.amount) }] : [];
  };
  const items = parts.bills?.items ?? [];
  const moreBills = (['power', 'water'] as const).flatMap((utility) => {
    const all = parts.bills?.of_all?.[utility];
    return all && card.billing ? [{ utility, all, listed: items.filter((b) => b.utility === utility).length, href: billsHref(utility, card.billing.id) }] : [];
  });
  return {
    id: card.id, kind: card.kind === 'company' ? 'company' : 'person', name: card.name, number: card.billing?.customer_number ?? '', taxId: card.tax_id ?? '', phone: card.phone ?? '', email: card.email ?? '',
    since: card.holdings.flatMap((h) => (h.starts_on ? [h.starts_on] : [])).sort()[0] ?? '',
    holdings: card.holdings.map(holding),
    contacts: card.contacts.map((p): Contact => ({ id: p.card_id, name: p.name, role: 'staff', words: cardRoleText(p.role), phone: '', app: channel.get(p.card_id) === 'app', bills: !!p.sees_bills, billsUntil: p.bills_until ?? '', left: p.left, ...(p.read_only ? { readOnly: true } : {}),
      channel: (channel.get(p.card_id) ?? 'none') as Contact['channel'], ...(!p.left && building.get(p.unit_id) ? { href: residentHref(building.get(p.unit_id) ?? '', p.unit_id, p.card_id) } : {}) })),
    bills: [...items.map(bill), ...(parts.dues ?? []).map(due)],
    inquiries: (parts.inquiries ?? []).map((i) => ({ id: i.id, kind: 'ticket' as const, title: i.subject, when: i.created_at, open: i.open, href: inquiryHref(i.id) })),
    access: [], power: last('power'), water: last('water'), accounts: { power: 0, water: 0 },
    meters: parts.meters.filter((m) => seesMeters(m.utility)).map((m) => ({ id: m.id, utility: m.utility === 'water' ? 'water' as const : 'power' as const, name: m.name, href: meterHref(m, card.billing?.id), from: m.starts_on, ...(m.ends_on ? { until: m.ends_on } : {}) })),
    ...(parts.meters.some((m) => !seesMeters(m.utility)) ? { useByBill: true } : {}),
    ...(parts.bills ? { owed: { toPay: Number(parts.bills.to_pay), open: parts.bills.open, late: parts.bills.late > 0, ...sidesOf(parts.bills) } } : {}),
    ...(card.elsewhere ? { elsewhere: true } : {}), ...(card.partial ? { partial: true } : {}),
    ...(moreBills.length ? { moreBills } : {}),
    ...(parts.bills_lost ? { billsLost: true } : {}),
    without,
  };
}
