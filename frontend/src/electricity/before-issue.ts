/** BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: the markup of what is said before a bill is issued, shared by the issue dialogs of the electricity and the water
 * bill, and the line of an automatic draft that waits because of it. */
import { html, nothing, type TemplateResult } from 'lit';
import { ApiError } from '../api/client';
import { alertBox } from './elec-ui';
import { BOTH, billedText, readingsText, smallSteps, uncheckedText, type BeforeIssue } from './before-issue-text';
import { tr } from '../i18n/msg/electricity';

export type { BeforeIssue };

/** Is there anything the person has to decide on? */
export const asks = (found: BeforeIssue | null): boolean => !!found?.revision;

/** An unusual reading is approved with a reason (the server refuses without one). */
const REASON_MAX = 300;
export const lacksReason = (found: BeforeIssue | null, reason: string): boolean => !!found?.reason_required && !reason.trim();

export function reasonField(found: BeforeIssue | null, reason: string, write: (text: string) => void): TemplateResult | typeof nothing {
  if (!found?.reason_required) return nothing;
  return html`<div class="fld"><label for="ir">${tr('למה מנפיקים בכל זאת')}</label>
    <textarea id="ir" data-issue-reason rows="2" maxlength=${REASON_MAX} aria-required="true" placeholder=${tr('חובה, נשמר בהיסטוריה של החשבון')} .value=${reason} @input=${(e: Event) => write((e.target as HTMLTextAreaElement).value)}></textarea></div>`;
}

export function beforeIssueNotice(found: BeforeIssue | null, medium: 'energy' | 'water'): TemplateResult | typeof nothing {
  if (!found) return nothing;
  const most = found.billed.length && found.readings.length ? BOTH : undefined;
  const t = billedText(found.billed, medium, most);
  const r = readingsText(found.readings, medium, most);
  const s = smallSteps(found.small, medium);
  return html`${found.billed.length
    ? html`<div data-same-days>${alertBox('warn', html`<div>${t.lead}</div>
        ${t.rows.map((x) => html`<div data-same-days-row=${x.id}><b>${x.who}</b> · <span class="num">${x.number}</span> · ${x.days}${x.meters ? html` · ${x.meters}` : nothing}</div>`)}
        ${t.more ? html`<div class="mut">${t.more}</div>` : nothing}${t.ratio ? html`<div>${t.ratio}</div>` : nothing}`)}</div>`
    : nothing}${found.readings.length
    ? html`<div data-odd-readings>${alertBox('warn', html`${r.rows.map((x) => html`<div>${x}</div>`)}${r.more ? html`<div class="mut">${r.more}</div>` : nothing}`)}</div>`
    : nothing}${found.small.length ? html`<div class="mut" data-small-steps>${s.rows.map((x) => html`<div>${x}</div>`)}${s.more ? html`<div>${s.more}</div>` : nothing}</div>` : nothing}${found.unchecked_until ? html`<div class="mut" data-unchecked>${uncheckedText(found.unchecked_until)}</div>` : nothing}`;
}

/** What the server refused the issue with, when that is why it refused. */
export function beforeIssueOf(e: unknown): BeforeIssue | null {
  return e instanceof ApiError && e.code === 'issue_needs_confirmation' ? (e.body.details as unknown as BeforeIssue) : null;
}

export const waitsText = (why: 'billed_days' | 'meter_reading' | 'meter_limit'): string =>
  why === 'billed_days'
    ? tr('מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר')
    : why === 'meter_limit'
      ? tr('מחכה לאישור: המגבלה של אחד המונים כנראה נמוכה מדי')
      : tr('מחכה לאישור: בתקופה יש קריאה חריגה של מונה');
