/**
 * CUSTOMER-TURNOVER-UI-2780 (the design preview only; `?mockup=turnover` on the development server): invented people and amounts, answered in
 * the shape of the server's contract. Nothing here is fetched by a product build. tests/unit-customer-turnover-2780.spec.ts holds the shape.
 */
import type { TurnoverAsk, TurnoverSource } from '../api/customer-turnover';
import type { CustomerCard, CustomerHead } from '../api/generated/wire-customers';
import type { Turnover, TurnoverAccount, TurnoverDays, TurnoverIssue, TurnoverPerson, TurnoverPlace, TurnoverPreview, TurnoverResident } from '../api/generated/wire-customer-turnover';
import { fmtDate } from '../electricity/elec-format';
import { addDays, daysInclusive } from '../format/day-key';

/** A quantity inside a sentence, as the server writes it (turnover_hour.plain). */
const figures = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
const plain = (x: string | null | undefined): string => figures.format(Number(x ?? 0));

export type DemoState = 'preview' | 'missing' | 'blocked' | 'worst';
const DEMO_TODAY = '2026-12-22';
const HOLDING = 'h412';
const NAMED = { he: 'דירה 412', en: 'Apartment 412', ar: 'شقة 412', ru: 'Квартира 412' };
/** Somebody who is registered in the building already. */
const KNOWN = { card_id: 'p7', name: 'רוני שדה', unit_id: 'u305', unit_label: '305', unit_name: { he: 'דירה 305', en: 'Apartment 305', ar: 'شقة 305', ru: 'Квартира 305' }, building_name: 'מגדל האלה', can_link: true };
const LONG = 'אלכסנדרה ויסנייבסקה-קובלצ׳יק ושות׳, ייבוא ושיווק (2009) בע״מ';

const days = (from: string, to: string, fromTime?: string, toTime?: string): TurnoverDays =>
  ({ from, to, days: daysInclusive(from, to), ...(fromTime ? { from_time: fromTime } : {}), ...(toTime ? { to_time: toTime } : {}) });
/** The clock is moved back on this night at 02:00, so every minute from 01:00 comes twice. */
const TWICE = '2026-10-25';
const cameTwice = (day: string, time?: string): boolean => day === TWICE && !!time?.startsWith('01:');
const head = (id: string, name: string, number: string, phone: string, kind = 'person'): CustomerHead => ({ id, kind, name, revision: 1, billing: number ? { id: `e-${id}`, customer_number: number, closed: false } : null, phone });

/** The source of the examples. `state`: what the preview finds. */
export function demoTurnovers(state: DemoState): TurnoverSource {
  const worst = state === 'worst';
  const leaver = worst ? LONG : 'נועה ברקת';
  const place: TurnoverPlace = { holding_id: HOLDING, unit_id: 'u412', floor_id: null, label: '412', kind: 'apartment', unit_name: NAMED, floor_name: 'קומה 4', building_id: 'b1', building_name: 'מגדל האלה' };
  const customers = [
    head('c2', leaver, '1067', '050-555-0171'), head('c5', 'אופק מזור', '1077', '050-555-0177'), head('c6', 'סטודיו אופק', '1083', '050-555-0183', 'company'),
    head('c7', 'ענבר גלים דפוס', '1055', '050-555-0155', 'company'), head('c8', 'תמר ניב', '', '050-555-0168'), head('c9', 'רועי אשכול', '1091', '050-555-0191'), head('c10', 'גליה שקד', '1096', '050-555-0196'),
  ];
  const card: CustomerCard = {
    id: 'c2', kind: 'person', name: leaver, revision: 3, billing: { id: 'e-c2', customer_number: '1067', closed: false }, phone: '050-555-0171',
    holdings: [{ id: HOLDING, unit_id: 'u412', floor_id: null, label: '412', kind: 'apartment', unit_name: NAMED, floor_name: 'קומה 4', building_id: 'b1', building_name: 'מגדל האלה', starts_on: '2026-03-01', ends_on: null, running: true, together: false }],
    contacts: ['נועה ברקת', 'איתן ברקת', 'חיה דרורי'].map((name, i) => ({ card_id: `p${i + 1}`, name, role: i === 2 ? 'owner' : 'renter', unit_id: 'u412', left: false, sees_bills: i === 0, bills_until: null })), elsewhere: false,
    may: { details: [], water_details: false, gives_bills: true, entry_day: false, separate: false, turns: [HOLDING] },
  };
  let last: TurnoverPreview | null = null;
  let kept: Turnover[] = [];
  let linked = false;

  const people = (ask: TurnoverAsk): TurnoverPerson[] => {
    const row = (id: string, name: string, side: TurnoverPerson['side'], action: TurnoverPerson['action']): TurnoverPerson => ({ card_id: id, name, unit_id: 'u412', unit_label: '412', unit_name: NAMED, side, action, passes: null });
    const leaves = (id: string, name: string, usual: boolean) => row(id, name, 'leaving', (ask.leaving ? ask.leaving.includes(id) : usual) ? 'disconnect' : 'stay');
    const enters = (id: string, name: string) => (ask.next?.contacts?.includes(id) ? [{ ...row(id, name, 'entering', 'start'), passes: id === 'p9' && (worst || state === 'missing') ? ('moves' as const) : null }] : []);
    return [leaves('p1', leaver, true), leaves('p2', 'איתן ברקת', true), ...(linked ? [leaves('p8', 'ליאור שחף', true)] : []), leaves('p3', 'חיה דרורי', false), ...enters('p9', 'עומר דגן'), ...enters('p8', 'ליאור שחף'),
      ...(ask.next?.resident?.card_id === KNOWN.card_id ? [row(KNOWN.card_id, KNOWN.name, 'entering', 'add_unit')] : [])];
  };
  /** The resident card of who enters: a phone that ends with 0199 is registered in the building already. */
  const residentOf = (ask: TurnoverAsk, name: string, phone: string, folk: TurnoverPerson[]): TurnoverResident | null => {
    const said = ask.next?.resident;
    if (!said) return null;
    const known = said.make !== false && phone.endsWith('0199') ? [KNOWN] : [];
    const quiet = said.make === false || known.length > 0 || (ask.next?.kind === 'company' && !said.name) || folk.some((p) => p.side === 'entering' && p.name === name);
    if (said.card_id) return { action: 'link', name: KNOWN.name, with_phone: true, known };
    return quiet ? { action: null, name: null, with_phone: false, known } : { action: 'make', name: said.name ?? name, with_phone: !!phone, known };
  };

  const account = (medium: 'energy' | 'water', ask: TurnoverAsk, endsOn: string, gap: TurnoverDays | null): TurnoverAccount => {
    const power = medium === 'energy';
    const unit = power ? ('kWh' as const) : ('m3' as const);
    const silent = state === 'missing' && power;
    const [id, meter, name] = power ? ['a-e412', 'm-e412', 'חשמל - 412'] : ['a-w412', 'm-w412', 'מים - 412'];
    const start = ask.starts_on ?? null;
    const midnight = (d: string) => `${d}T00:00:00+02:00`;
    if (ask.accounts && !ask.accounts.some((a) => a.id === id)) return { medium, id, name, chosen: false, paused: false, final: null, meters: [], replaces: [], empty: null, opens: null, continues: null };
    const month = `${endsOn.slice(0, 7)}-01`;
    const [out, into] = [ask.ends_time, start ? ask.starts_time : undefined];
    const beside = (side: 'closing' | 'opening', measured: string) => {
      const said = ask.typed?.find((x) => x.meter_id === meter && x.side === side);
      if (!said) return {};
      const [off, limit] = [Number(said.value) - Number(measured), power ? 5 : 0.5];
      return { [side]: silent ? { value: said.value, difference: null, limit: null, large: false } : { value: said.value, difference: off.toFixed(3), limit: limit.toFixed(3), large: Math.abs(off) > limit } };
    };
    const typed = { ...beside('closing', power ? '84210.000' : '1184.200'), ...beside('opening', power ? '84212.300' : '1184.200') };
    return {
      medium, id, name, chosen: true, paused: false, continues: null,
      final: { period: days(month, endsOn, undefined, out), quantity: power ? (worst ? '92843.10' : silent ? '194.40' : '206.00') : '5.50', unit, total: power ? (worst ? '128430.55' : silent ? '194.68' : '206.30') : '44.20', bill_id: null },
      meters: [{
        meter_id: meter, name: power ? 'מונה חשמל 412' : 'מונה מים 412',
        closing: silent ? { at: `${addDays(endsOn, -1)}T09:20:00+02:00`, value: '84198.400', kind: 'last_report' } : { at: out ? `${endsOn}T${out}:00+02:00` : midnight(addDays(endsOn, 1)), value: power ? '84210.000' : '1184.200', kind: 'reading' },
        opening: !start ? null : silent ? { at: null, value: null, kind: 'none' } : { at: into ? `${start}T${into}:00+02:00` : midnight(start), value: power ? (gap ? '84212.300' : '84210.000') : '1184.200', kind: 'reading' },
        manual: silent ? { path: `/energy/meters/${meter}/manual-readings`, read_at: midnight(start ?? addDays(endsOn, 1)), unit } : null,
        ...(Object.keys(typed).length ? { typed } : {}),
      }],
      replaces: worst && power ? [{ bill_id: 'd-1', period: days(month, addDays(month, 27)), total: '241.10' }] : [],
      empty: gap ? { period: gap, quantity: silent ? null : power ? '2.30' : '0.00', unit } : null,
      opens: start ? { name, first_period_start: start, tariff_name: power ? 'תעריף ביתי' : 'תעריף מים', auto_mode: 'draft' } : null,
    };
  };

  const missingIn = (ask: TurnoverAsk, endsOn: string): TurnoverIssue[] => {
    if (state !== 'missing') return [];
    const meter = { medium: 'energy' as const, account_id: 'a-e412', meter_id: 'm-e412' };
    return [
      { code: 'not_reported', text: `"מונה חשמל 412" לא דיווח עד סוף ${fmtDate(endsOn)}. החשבון הסופי יסתיים בדיווח האחרון שלו.`, ...meter },
      ...(ask.starts_on ? [{ code: 'no_opening_reading', text: `אין קריאה של "מונה חשמל 412" ליום הכניסה, ${fmtDate(ask.starts_on)}.`, ...meter }] : []),
      ...(linked || ask.next?.contacts?.includes('p8') ? [] : [{ code: 'resident_unlinked', text: 'הכרטיס של ליאור שחף רשום במקום הזה ואינו שייך לאף לקוח, ולכן הטלפון יישאר מחובר למקום.', card_id: 'p8' }]),
    ];
  };

  const view = (ask: TurnoverAsk): TurnoverPreview => {
    const endsOn = ask.ends_on ?? addDays(DEMO_TODAY, -1);
    const start = ask.starts_on ?? null;
    const [out, into] = [ask.ends_time, start ? ask.starts_time : undefined];
    const [left, came] = [out ? `${endsOn} ${out}` : `${addDays(endsOn, 1)} 00:00`, start ? `${start} ${into ?? '00:00'}` : ''];
    const gap = start && left < came ? days(out ? endsOn : addDays(endsOn, 1), into ? start : addDays(start, -1), out, into) : null;
    const twice = [...(cameTwice(endsOn, out) ? ['ends_time' as const] : []), ...(start && cameTwice(start, into) ? ['starts_time' as const] : [])];
    const known = customers.find((c) => c.id === ask.next?.customer_id);
    const folk = people(ask);
    const resident = residentOf(ask, known?.name ?? ask.next?.name ?? '', known?.phone ?? ask.next?.phone ?? '', folk);
    const missing = [...missingIn(ask, endsOn), ...(resident?.known.length && !resident.action ? [{ code: 'card_same', card_id: KNOWN.card_id, text: `לטלפון או ללקוח הזה כבר יש כרטיס דייר בבניין: ${KNOWN.name}. אפשר לשייך את הכרטיס ללקוח שנכנס. בלי שיוך לא ייפתח כרטיס נוסף.` }] : [])];
    const blockers: TurnoverIssue[] = state !== 'blocked' && !worst ? [] : [
      { code: 'billed_after', text: `חשבון 2026-0412 כבר הופק וכולל ימים אחרי ${fmtDate(endsOn)}. חשבון שהופק לא משתנה: יש לתקן או לבטל אותו, או לבחור יום אחר.`, medium: 'energy', account_id: 'a-e412', bill_id: 'b-77' },
    ];
    const accounts = [account('energy', ask, endsOn, gap), account('water', ask, endsOn, gap)];
    for (const a of accounts) {
      for (const m of a.meters) {
        for (const side of ['closing', 'opening'] as const) {
          const x = m.typed?.[side];
          if (x?.large) missing.push({ code: 'reading_differs', medium: a.medium, account_id: a.id, meter_id: m.meter_id, text: `על המונה "${m.name}" הוקלד ${plain(x.value)}, והמדידה היא ${plain(m[side]?.value)}. ההפרש הוא ${plain(x.difference?.replace('-', ''))} ${a.medium === 'water' ? 'מ״ק' : 'קוט״ש'}, יותר מהמותר (${plain(x.limit)}). החשבון הוא לפי המדידה. אפשר לתקן את מה שהוקלד, או לכתוב סיבה ולהמשיך.` });
        }
      }
    }
    return {
      plan: JSON.stringify(ask).length.toString(16).padStart(64, '0'), ready: !missing.length && !blockers.length, customer: { id: 'c2', name: leaver },
      next: ask.next ? { id: ask.next.customer_id ?? null, name: known?.name ?? ask.next.name ?? '', opens_billing: !known?.billing } : null, place, ends_on: endsOn, starts_on: start, empty: gap,
      ...(out ? { ends_time: out } : {}), ...(into ? { starts_time: into } : {}), ...(twice.length ? { twice } : {}),
      accounts, people: folk, ...(resident ? { resident } : {}), same: [], blockers, missing,
      notes: folk.flatMap((p) => (p.passes ? [
        { code: 'contact_moves', card_id: p.card_id, text: `הכרטיס של ${p.name} רשום היום אצל ${leaver}, ויעבור אל ${known?.name ?? ask.next?.name ?? ''}.` },
        { code: 'bills_until', card_id: p.card_id, text: `הכרטיס של ${p.name} לא עובר עם ${leaver}, ולכן החשבונות של ${leaver} יישארו פתוחים לו רק עד ${fmtDate(endsOn)}.` },
      ] : [])),
      permanent: folk.filter((p) => p.action === 'disconnect').map((p) => ({ code: 'phones_disconnected', text: `הטלפונים של ${p.name} ינותקו מהאפליקציה, וביטול לא יחבר אותם מחדש.`, card_id: p.card_id })),
    };
  };

  const later = <T>(value: T): Promise<T> => Promise.resolve(structuredClone(value));
  return {
    today: () => DEMO_TODAY,
    card: () => later(card),
    customers: () => later(customers),
    people: () => later([...card.contacts.map((c) => ({ id: c.card_id, name: c.name })), { id: 'p9', name: 'עומר דגן' }, ...(state === 'missing' ? [{ id: 'p8', name: 'ליאור שחף' }] : [])]),
    holders: () => later(customers.slice(0, 1)),
    bill: (account) => later({ id: `hand-${account.id}` }),
    link: () => {
      linked = true;
      return later(card);
    },
    preview: (_id, ask) => later((last = view(ask))),
    save: async (id, ask) => {
      const v = last ?? view(ask);
      const done: Turnover = {
        id: 't-1', created_at: `${DEMO_TODAY}T10:00:00+02:00`, side: 'leaving', customer: { id, name: leaver }, next: null, place, ends_on: v.ends_on, starts_on: v.starts_on, opened: [],
        ...(v.ends_time ? { ends_time: v.ends_time } : {}), ...(v.starts_time ? { starts_time: v.starts_time } : {}), ...(ask.reason ? { reason: ask.reason } : {}),
        finals: v.accounts.flatMap((a) => (a.final ? [{ medium: a.medium, account_id: a.id, bill_id: `new-${a.id}`, period: a.final.period, state: 'draft' as const, total: a.final.total }] : [])),
        undo: { possible: true, why: [], permanent: v.permanent },
      };
      kept = [done];
      return later(done);
    },
    list: () => later(kept),
    undo: (_id, id) => {
      kept = [];
      return later({ id, not_restored: last?.permanent ?? [] });
    },
  };
}
