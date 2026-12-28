/** METER-OPENING-READING-2830: what is counted because of a typed reading, in electricity's words (electricity/reading-use.ts) and in cubic metres. */
import { html, nothing } from 'lit';
import type { WaterReadingUse } from '../api/generated/wire-consumption';
import { wt } from './i18n';
import { m3OfL } from './ui';
import { waterZone } from './access';
import { zonedDateTime } from './zone-time';

/** Whether the amount is shown before the save. A gap that is only divided is counted already, so it is asked about only when a part of it is unusual. */
export const asksFirst = (u: WaterReadingUse | null | undefined): u is WaterReadingUse => !!u && (u.unusual || (!u.divided && u.typical_daily_litres === null));

/** `bill`: all of it goes into the bill on the screen. */
export function waterUse(u: WaterReadingUse, bill = false) {
  const at = { v: m3OfL(u.litres), from: zonedDateTime(u.from, waterZone()), to: zonedDateTime(u.to, waterZone()) };
  return html`<div data-reading-use=${u.unusual ? 'unusual' : 'unknown'}>
    ${u.unusual ? html`<div><b>${wt('readingUseHigh')}</b></div>` : nothing}
    <div data-reading-use-amount>${wt(u.divided ? 'readingUseDivided' : bill ? 'readingUseBill' : 'readingUseAdd', at)}</div>
    <div>${u.typical_daily_litres === null ? wt('readingUseUnknown') : wt('readingUseTypical', { e: m3OfL(u.expected_litres), d: m3OfL(u.typical_daily_litres) })}</div></div>`;
}
