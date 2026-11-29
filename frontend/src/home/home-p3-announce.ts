// HOME-V3-P3-2432: "כריזה בבית" - a short spoken message to the room or the whole house through the existing announcement route
// (POST announcements, media.announce, its own rate limit, quiet hours and audit). A ready message (the installation's routine
// templates) or a short text of one's own. The emergency announcement is NOT here: it stays in the full interface (owner decision).
// A locked wall panel announces to its own room only.
import { html } from 'lit';
import { ApiError, describeError, post } from '../api/client';
import { physicalOutcome } from '../api/physical-outcome';
import { RequestMemo } from '../api/request-memo';
import type { P3 } from './home-p3';
import { tr } from '../i18n/msg/home';

/** FIX-MH4-2572 (MH4-07): the id of an announcement whose answer was lost (api/request-memo.ts). */
const memo = new RequestMemo();

export function announceSheet(p: P3) {
  const h = p.h;
  const ann = p.ann;
  if (!ann) return html``;
  const ic = p.icon;
  const r = h.ctx();
  const here = !!r && ann.areas.some((a) => a.area_id === r.id);
  const locked = h.kioskLocked();
  const d = p.draft;
  const where = locked ? 'room' : d.where === 'room' && here ? 'room' : 'house';
  const tpl = ann.templates.find((t) => t.id === d.msg) ?? null;
  const text = (tpl ? tpl.text.he : d.text ?? '').trim();
  const close = () => { h.ovl = null; h.requestUpdate(); };
  const set = (patch: Partial<typeof d>) => { p.draft = { ...d, ...patch }; h.requestUpdate(); };
  const list = p.paged('p3ann', ann.templates, h.phone ? 4 : 6);
  const send = async () => {
    if (!text) return;
    close();
    const body = { scope: where === 'room' ? 'area' : 'all', ref: where === 'room' && r ? r.id : '*', text: text.slice(0, ann.max), language: 'he', ...(tpl ? { template_id: tpl.id } : {}) };
    // FIX-MH4-2572 (MH4-07): a request id; a second press of the same announcement after a lost answer re-sends that id (the server
    // answers with the first one instead of announcing twice). The answer means "sent to the speakers", not "heard".
    const sig = JSON.stringify(body);
    const id = memo.idFor(sig, Date.now());
    try {
      const res = await post<{ status?: string }>('announcements', { ...body, client_request_id: id });
      memo.answered();
      h.toast(res?.status === 'queued' ? tr('ההודעה תושמע כשיסתיימו השעות השקטות') : where === 'room' && r ? tr('ההודעה נשלחה לרמקולים ב{name}', { name: r.name }) : tr('ההודעה נשלחה לרמקולים בכל הבית'));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'speak_failed') {
        // FIX-MH5-2573 (MH5-03): the speech engine failed part way - some speakers may already have spoken. The server forgets the id
        // (the announcement ended), so a second press is a NEW announcement: said as it is, with no "will not play twice" promise
        memo.answered();
        h.toast(tr('ההודעה לא הושמעה בכל הרמקולים - ייתכן שחלק כבר השמיעו אותה. לחיצה נוספת תשמיע אותה שוב בכל הרמקולים.'), null, 'warn');
        return;
      }
      if (physicalOutcome(err) === 'unknown') {
        memo.unknown(sig, id, Date.now());
        h.toast(tr('לא ידוע אם ההודעה הושמעה. בדקו לפני ששולחים שוב - אותה הודעה שתישלח שוב בדקות הקרובות לא תושמע פעמיים.'), null, 'warn');
        return;
      }
      if (!(err instanceof ApiError && err.code === 'request_in_progress')) memo.answered();
      h.toast(describeError(err));
    }
  };
  return html`<div class="hscrim" @click=${close}></div><section class="sheet dialog wide v3" role="dialog" aria-modal="true" aria-label="${tr('כריזה בבית')}" data-p3-sheet="announce">
    <header class="menu-h">${ic('horn')}<span class="mh-t"><b>${tr('כריזה בבית')}</b><span class="muted">${tr('הודעה קולית ברמקולים')}</span></span><button class="rb" aria-label="${tr('סגור')}" @click=${close}>${ic('x')}</button></header>
    ${ann.templates.length ? html`<div class="chipset" role="radiogroup" aria-label="${tr('הודעה מוכנה')}">${list.items.map((t) => html`<button class="chip2" role="radio" aria-checked=${String(d.msg === t.id)} aria-pressed=${String(d.msg === t.id)} data-p3-tpl=${t.id} @click=${() => set({ msg: d.msg === t.id ? null : t.id })}>${t.name.he || t.id}</button>`)}${h.pager('p3ann', list.pages)}</div>` : ''}
    <label class="fld">${ann.templates.length ? tr('או כתבו הודעה משלכם') : tr('מה להכריז?')}<input class="inp" type="text" maxlength=${ann.max} .value=${tpl ? '' : d.text ?? ''} placeholder="${tr('למשל: ארוחת ערב מוכנה')}" ?disabled=${!!tpl} data-p3-ann-text @input=${(e: Event) => { p.draft = { ...p.draft, text: (e.target as HTMLInputElement).value, msg: null }; h.requestUpdate(); }}></label>
    ${locked ? html`<p class="muted">${tr('ההודעה תושמע ב')}${r?.name ?? tr('חדר הזה')}.</p>` : (here && r ? html`<div class="setrow flat"><span class="sname">${tr('איפה')}</span>${p.seg([['room', r.name], ['house', tr('כל הבית')]], where, tr('איפה'), (v) => set({ where: v as 'room' | 'house' }))}</div>`
      : html`<div class="setrow flat" data-p3-ann-where="house"><span class="sname">${tr('איפה')}</span><b class="mid-l">${tr('כל הבית')}</b></div>`)}
    <div class="dlg-acts"><button class="hbtn strong" data-p3-ann-send ?disabled=${!text} @click=${() => void send()}>${ic('horn')}${tr('הכרז')}</button><button class="hbtn" @click=${close}>${tr('ביטול')}</button></div></section>`;
}
