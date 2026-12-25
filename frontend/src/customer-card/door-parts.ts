/** CUSTOMER-CARD-2780: what the two creation forms share - the meters of the place with an account on them, and what one press makes. */
import { html, nothing } from 'lit';
import '../components/sw-checkbox';
import '../components/sw-dropdown';
import '../components/sw-icon';
import { checkedOf } from '../components/sw-checkbox-logic';
import type { AccountOffer, CustomerPreview } from '../api/generated/wire-customer-doors';
import type { TabsModeController } from '../shell/tabs-mode';
import { tr } from '../i18n/msg/customer-card';
import type { Medium } from './doors';
import { day, own, whole } from './words';

const MADE = (m: CustomerPreview['makes'][number]): string =>
  m === 'customer' ? tr('לקוח') : m === 'place' ? tr('יחידה נוספת') : m === 'contact' ? tr('איש קשר') : m === 'resident' ? tr('קישור לדייר הקיים') : m === 'electricity_account' ? tr('קבוצת מוני חשמל') : tr('קבוצת מוני מים');

/** What one press creates, so nobody is surprised by a second record. */
export const madeTags = (makes: CustomerPreview['makes']) => html`<div class="sum" data-makes=${makes.join(' ')}><span>${tr('ייווצר:')}</span>${makes.map((m) => html`<span class="tag acc">${MADE(m)}</span>`)}</div>`;

/** Why a meter of the place is not in the account, in one sentence. */
const leftOut = (m: AccountOffer['left_out'][number]): string =>
  m.why === 'shared' ? tr('המונה הראשי של הקומה, "{meter}", לא נספר, כדי שלא יחויבו פעמיים.', { meter: m.name })
    : m.why === 'charged' ? tr('"{meter}" כבר נמצא בקבוצת המונים {account}.', { meter: own(m.name), account: own(m.account?.name ?? '') }) : tr('"{meter}" לא פעיל עכשיו.', { meter: m.name });

interface AccountsView {
  place: string;
  on: ReadonlySet<Medium>;
  tariffs: Partial<Record<Medium, string>>;
  tabs: TabsModeController;
  tall: boolean;
  flip(m: Medium, on: boolean): void;
  tariff(m: Medium, id: string): void;
}

export function accountsList(offers: readonly AccountOffer[], v: AccountsView) {
  const one = (o: AccountOffer) => {
    const [first] = o.meters;
    const power = o.medium === 'electricity';
    const notes = o.left_out.map(leftOut);
    if (!first && !notes.length) return nothing;
    const title = !first ? (power ? tr('אין מונה חשמל פנוי') : tr('אין מונה מים פנוי'))
      : o.meters.length > 1 ? (power ? tr('{n} מוני חשמל ב{place}', { n: o.meters.length, place: v.place }) : tr('{n} מוני מים ב{place}', { n: o.meters.length, place: v.place }))
        : power ? tr('מונה חשמל "{meter}"', { meter: first.name }) : tr('מונה מים "{meter}"', { meter: first.name });
    const read = !first ? '' : o.meters.length > 1 ? tr('חשבון אחד לכולם יחד') : first.value === null ? tr('אין עדיין קריאה') : power ? tr('הקריאה האחרונה {n} קוט״ש', { n: whole(first.value) }) : tr('הקריאה האחרונה {n} מ״ק', { n: whole(first.value) });
    const can = !!first && o.tariffs.length > 0;
    const on = can && v.on.has(o.medium);
    return html`<div class="well meters" data-medium=${o.medium}><sw-icon name=${power ? 'bolt' : 'drop'} size="18"></sw-icon>
      <div class="tx"><b title=${title}>${title}</b>${read ? html`<small>${read}</small>` : nothing}${notes.map((n) => html`<small class="left">${n}</small>`)}${on && o.by_hand ? html`<small class="left" data-over-already>${tr('כבר הסתיימו הימים מ־{first} עד {last}, ולכן ההרצה האוטומטית לא תכין להם חשבון. אחרי השמירה צריך להכין אותו ידנית, בקבוצת המונים של הלקוח.', { first: day(o.by_hand.from), last: day(o.by_hand.to) })}</small>` : nothing}${first && !can ? html`<small class="left">${tr('אין עדיין תעריף. אפשר לפתוח קבוצת מונים אחרי שמגדירים תעריף.')}</small>` : nothing}</div>
      ${on && o.tariffs.length > 1 ? html`<sw-dropdown ?tall=${v.tall} dd-style=${v.tabs.ddStyle} dd-size=${v.tabs.ddSize} dd-ring=${v.tabs.ddRing} dd-panel=${v.tabs.ddPanel} label=${tr('תעריף')} .items=${o.tariffs.map((t) => ({ id: t.id, label: t.name }))}
        .value=${v.tariffs[o.medium] ?? o.tariff_id ?? ''} @change=${(e: CustomEvent<{ id: string }>) => v.tariff(o.medium, e.detail.id)}></sw-dropdown>` : nothing}
      ${first ? html`<sw-checkbox label=${tr('לפתוח קבוצת מונים')} .checked=${on} ?disabled=${!can} @change=${(e: Event) => v.flip(o.medium, checkedOf(e))}></sw-checkbox>` : nothing}</div>`;
  };
  const lines = offers.map(one).filter((x) => x !== nothing);
  return lines.length ? html`<div class="list" role="group" aria-label=${tr('מונים במקום הזה')}><h3>${tr('לפתוח קבוצת מונים?')}</h3>${lines}</div>` : nothing;
}
