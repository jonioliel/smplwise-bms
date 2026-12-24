/** BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: the markup of what is said before a bill is issued, shared by the issue dialogs of the electricity and the water
 * bill, and the line of an automatic draft that waits because of it. */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-button';
import { ApiError } from '../api/client';
import { alertBox } from './elec-ui';
import { BOTH, billedText, readingsText, removedText, smallSteps, unbilledText, uncheckedText, type BeforeIssue, type Medium } from './before-issue-text';
import type { JumpWindow } from './bill-jump';
import { tr } from '../i18n/msg/electricity';

export type { BeforeIssue };
export { waitsText } from './before-issue-text';

/** Is there anything the person has to decide on? */
export const asks = (found: BeforeIssue | null): boolean => !!found?.revision;

/** An unusual reading is approved with a reason (the server refuses without one). */
export const REASON_MAX = 300;
export const lacksReason = (found: BeforeIssue | null, reason: string): boolean => !!found?.reason_required && !reason.trim();

export function reasonField(found: BeforeIssue | null, reason: string, write: (text: string) => void): TemplateResult | typeof nothing {
  if (!found?.reason_required) return nothing;
  return html`<div class="fld"><label for="ir">${tr('למה מנפיקים בכל זאת')}</label>
    <textarea id="ir" data-issue-reason rows="2" maxlength=${REASON_MAX} aria-required="true" placeholder=${tr('חובה, נשמר בהיסטוריה של החשבון')} .value=${reason} @input=${(e: Event) => write((e.target as HTMLTextAreaElement).value)}></textarea></div>`;
}

/** `jump`: the window that takes a jump off, or puts it back (bill-jump.ts). */
export function beforeIssueNotice(found: BeforeIssue | null, medium: Medium, jump: JumpWindow): TemplateResult | typeof nothing {
  if (!found) return nothing;
  const most = found.billed.length && found.readings.length ? BOTH : undefined;
  // a key under a reading needs the height of a bill's line
  const t = billedText(found.billed, medium, most && found.readings.slice(0, most).some((x) => x.take_off) ? 1 : most);
  // both that a fall can mean take the height of two readings
  const r = readingsText(found.readings, medium, most && found.readings.slice(0, most).some((x) => x.kind === 'level_down') ? 1 : most);
  const s = smallSteps(found.small, medium);
  const gone = removedText(found.removed, medium);
  const hours = unbilledText(found.unbilled_hours, medium);
  return html`${found.billed.length
    ? html`<div data-same-days>${alertBox('warn', html`<div>${t.lead}</div>
        ${t.rows.map((x) => html`<div data-same-days-row=${x.id}><b>${x.who}</b> · <span class="num">${x.number}</span> · ${x.days}${x.meters ? html` · ${x.meters}` : nothing}</div>`)}
        ${t.more ? html`<div class="mut">${t.more}</div>` : nothing}${t.ratio ? html`<div>${t.ratio}</div>` : nothing}`)}</div>`
    : nothing}${found.readings.length
    ? html`<div data-odd-readings>${alertBox('warn', html`${r.rows.map((text, i) => html`<div class="row" data-odd-row><span class="grow">${text}</span>${found.readings[i].take_off ? html`<sw-button size="sm" data-take-off @click=${() => jump.takeOff(found.readings[i])}>${tr('הורדה מהחשבון')}</sw-button>` : nothing}</div>`)}${r.more ? html`<div class="mut">${r.more}</div>` : nothing}`)}</div>`
    : nothing}${found.removed.length
    ? html`<div data-removed>${alertBox('ok', html`${gone.rows.map((text, i) => html`<div class="row" data-removed-row><span class="grow">${text}</span>${found.removed[i].bill ? nothing : html`<sw-button size="sm" data-put-back @click=${() => jump.putBack(found.removed[i])}>${tr('החזרה')}</sw-button>`}</div>`)}${gone.more ? html`<div class="mut">${gone.more}</div>` : nothing}`)}</div>`
    : nothing}${found.unbilled_hours.length
    ? html`<div data-unbilled-hours>${alertBox('warn', html`${hours.rows.map((text) => html`<div>${text}</div>`)}${hours.more ? html`<div class="mut">${hours.more}</div>` : nothing}`)}</div>`
    : nothing}${found.small.length ? html`<div class="mut" data-small-steps>${s.rows.map((x) => html`<div>${x}</div>`)}${s.more ? html`<div>${s.more}</div>` : nothing}</div>` : nothing}${found.unchecked_until ? html`<div class="mut" data-unchecked>${uncheckedText(found.unchecked_until)}</div>` : nothing}`;
}

/** What the server refused the issue with, when that is why it refused. */
export function beforeIssueOf(e: unknown): BeforeIssue | null {
  return e instanceof ApiError && e.code === 'issue_needs_confirmation' ? (e.body.details as unknown as BeforeIssue) : null;
}
