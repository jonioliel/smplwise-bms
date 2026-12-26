/** BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800: the markup of what is said before a bill is issued, shared by the issue dialogs of the electricity and the water
 * bill, and the line of an automatic draft that waits because of it. */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-button';
import { ApiError } from '../api/client';
import { canOpen } from '../shell/can-open';
import { energyAccess } from './access';
import { go, href, route } from './elec-routes';
import { alertBox } from './elec-ui';
import { BOTH, alsoKey, alsoText, billedText, climbedText, readingsText, removedText, smallSteps, unbilledText, uncheckedText, type Also, type BeforeIssue, type Medium } from './before-issue-text';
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

/** Opens the correction of an issued bill: the draft that is there, or a new one. */
export interface Correction {
  id: string;
  draft: string | null;
}
type Fix = (c: Correction) => void;

/** BILL-JUMP-MIDNIGHT-2810: issued bills with another decision about the same jump. Of an issued bill (`fix`) each has the key that opens the correction; `id`: this bill. */
export function alsoNotice(list: Also[] | undefined, medium: Medium, fix?: { id: string; open: Fix; busy: boolean }): TemplateResult | typeof nothing {
  if (!list?.length) return nothing;
  const t = alsoText(list, medium, !!fix);
  return html`<div data-also>${alertBox('warn', html`${t.rows.map((text, i) => {
    const a = list[i];
    const id = a.needs === 'this' ? fix?.id : a.bill?.id;
    return html`<div class="row" data-also-row=${a.needs}><span class="grow">${text}</span>${fix && a.bill && id ? html`<sw-button size="sm" data-correct-also ?disabled=${fix.busy} @click=${() => fix.open({ id, draft: a.correction_id })}>${alsoKey(a)}</sw-button>` : nothing}</div>`;
  })}${t.more ? html`<div class="mut">${t.more}</div>` : nothing}`)}</div>`;
}

/** BILL-NO-PAY-DETAILS-2830: nobody wrote how to pay, in the one section of the billing settings that both utilities use. Told, and it stops nothing; the key is for whoever
 * may write it there. */
function payMissingNotice(): TemplateResult {
  const may = energyAccess().manage && canOpen(href.settings('business'));
  return html`<div data-pay-missing>${alertBox('warn', html`<div class="row"><span class="grow">${tr('הדייר לא יראה איך לשלם, כי פרטי התשלום עוד לא מולאו.')}</span>${may ? html`<sw-button size="sm" data-pay-missing-go @click=${() => go(route.settings('business'))}>${tr('לפרטי התשלום')}</sw-button>` : nothing}</div>`)}</div>`;
}

/** `jump`: the window that takes a jump off, or puts it back (bill-jump.ts); `open`: the correction of the bill before, where its jump is put back. */
export function beforeIssueNotice(found: BeforeIssue | null, medium: Medium, jump: JumpWindow, open: Fix): TemplateResult | typeof nothing {
  if (!found) return nothing;
  const most = found.billed.length && found.readings.length ? BOTH : undefined;
  // a key under a reading needs the height of a bill's line
  const t = billedText(found.billed, medium, most && found.readings.slice(0, most).some((x) => x.take_off) ? 1 : most);
  // both that a fall can mean take the height of two readings
  const r = readingsText(found.readings, medium, most && found.readings.slice(0, most).some((x) => x.kind === 'level_down') ? 1 : most);
  const s = smallSteps(found.small, medium);
  const climbed = climbedText(found.small, medium);
  const gone = removedText(found.removed, medium);
  const hours = unbilledText(found.unbilled_hours, medium);
  return html`${found.billed.length
    ? html`<div data-same-days>${alertBox('warn', html`<div>${t.lead}</div>
        ${t.rows.map((x) => html`<div data-same-days-row=${x.id}><b>${x.who}</b> · <span class="num">${x.number}</span> · ${x.days}${x.meters ? html` · ${x.meters}` : nothing}</div>`)}
        ${t.more ? html`<div class="mut">${t.more}</div>` : nothing}${t.ratio ? html`<div>${t.ratio}</div>` : nothing}`)}</div>`
    : nothing}${found.readings.length
    ? html`<div data-odd-readings>${alertBox('warn', html`${r.rows.map((text, i) => html`<div class="row" data-odd-row><span class="grow">${text}</span>${found.readings[i].take_off ? html`<sw-button size="sm" data-take-off @click=${() => jump.takeOff(found.readings[i])}>${tr('הורדה מהחשבון')}</sw-button>` : nothing}</div>`)}${r.more ? html`<div class="mut">${r.more}</div>` : nothing}`)}</div>`
    : nothing}${found.removed.length
    ? html`<div data-removed>${alertBox('ok', html`${gone.rows.map((text, i) => html`<div class="row" data-removed-row><span class="grow">${text}</span>${removedKey(found.removed[i], jump, open)}</div>`)}${gone.more ? html`<div class="mut">${gone.more}</div>` : nothing}`)}</div>`
    : nothing}${climbed.rows.length ? html`<div data-climbed>${alertBox('warn', html`${climbed.rows.map((x) => html`<div>${x}</div>`)}${climbed.more ? html`<div class="mut">${climbed.more}</div>` : nothing}`)}</div>` : nothing}${found.unbilled_hours.length
    ? html`<div data-unbilled-hours>${alertBox('warn', html`${hours.rows.map((text) => html`<div>${text}</div>`)}${hours.more ? html`<div class="mut">${hours.more}</div>` : nothing}`)}</div>`
    : nothing}${alsoNotice(found.also, medium)}${found.pay_missing ? payMissingNotice() : nothing}${s.rows.length ? html`<div class="mut" data-small-steps>${s.rows.map((x) => html`<div>${x}</div>`)}${s.more ? html`<div>${s.more}</div>` : nothing}</div>` : nothing}${found.unchecked_until ? html`<div class="mut" data-unchecked>${uncheckedText(found.unchecked_until)}</div>` : nothing}`;
}

/** Put back here, or in the bill that took it off. */
function removedKey(r: BeforeIssue['removed'][number], jump: JumpWindow, open: Fix): TemplateResult | typeof nothing {
  if (!r.bill) return html`<sw-button size="sm" data-put-back @click=${() => jump.putBack(r)}>${tr('החזרה')}</sw-button>`;
  const there = r.decided;
  if (!there) return nothing;
  return html`<sw-button size="sm" data-correct-there @click=${() => open({ id: there.id, draft: there.correction_id })}>${tr('תיקון חשבון {no}', { no: there.number })}</sw-button>`;
}

/** What the server refused the issue with, when that is why it refused. It says there what is to be decided on; the other bills, and the
 * payment details that are missing, are as they were told (`was`). */
export function beforeIssueOf(e: unknown, was: BeforeIssue | null): BeforeIssue | null {
  return e instanceof ApiError && e.code === 'issue_needs_confirmation' ? { ...(e.body.details as unknown as BeforeIssue), also: was?.also ?? [], pay_missing: was?.pay_missing ?? false } : null;
}
