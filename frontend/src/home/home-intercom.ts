// HOME-V3-P1-2430: the intercom screen of the home interface (mockup v3 `S.intercom`): the call history, guests with a temporary door
// code, and who can come in (view only). Existing routes only:
//   calls   GET /intercom/calls (access.read; rows of stations the person may not read are left out by the server)
//   guests  GET/POST /access/visitors, DELETE /access/visitors/{id}, POST .../verify/send + .../verify/check - the visitor invitation
//           engine, OFF by default (`access.visitors`). Shown only to a person the home administrator marked (`guests`) who holds
//           `access.visitor.invite`; the server checks both again. The door code is NEVER shown here: the engine sends it to the guest's
//           phone after the host confirmed the guest's number (the mockup's "show code" sheet became that confirmation - see the change doc)
//   people  GET /intercom/people (access.people.read; names, validity and doors only - never phones, cards or codes)
import { uiLocale } from '../i18n/locale';
import { html, nothing } from 'lit';
import { registerScreen, type ExtOvl, type HomeHost } from './home-ext';
import { hi } from './home-icons';
import { paged } from './home-logic';
import { relTime } from './home-api';
import { registerMoreTile } from './more-registry';
import { ApiError, del, describeError, get, post } from '../api/client';
import type * as V3Wire from '../api/generated/wire-home-v3';
import { getCallLog, type CallLogRow } from '../api/intercom-calls';
import { canAnywhere } from '../api/session';
import { commandId } from '../api/request-id';
import { callResult, guestState } from './home-v3-words';
import { guestDoorLabels } from '../access-control/door-question';
import { fill, ict } from '../i18n/incoming-calls';
import { tr } from '../i18n/msg/home';
import { serverNow } from '../api/server-clock';
import { homeZone, ymdIn } from './home-zone';
import { guestDefaultHours, guestHours, guestWindow } from './home-guest-window'; // FIX-MH4-2572 (MH4-05); FIX-MH5-2573 (MH5-09)

interface Visitor {
  id: string; state: string | null; confirmed: boolean; valid_from: string | null; valid_until: string | null; end_reason?: string | null;
  doors: { station_id: string; name: string; relays: number[] }[]; visitor: { name: string | null; number: string | null }; own: boolean;
}
type GuestDoor = V3Wire.GuestDoor; // wire/home_v3.py (../api/generated/wire-home-v3.ts)
interface Person { id: string; display_name: string; active: boolean; valid_from: string | null; valid_until: string | null; stations: { station_id: string; enabled: boolean; doors: number[] }[] }
interface Draft { name: string; phone: string; door: string; day: 'today' | 'tom'; from: number; to: number; busy: boolean; error: string }

const st = {
  tab: 'calls' as 'calls' | 'guests' | 'people',
  calls: [] as CallLogRow[], callsLoaded: false,
  guests: [] as Visitor[], doors: [] as GuestDoor[], guestsOn: false, guestsLoaded: false,
  people: [] as Person[], peopleLoaded: false, peopleError: '',
  draft: null as Draft | null, find: '', verifyCode: '', verifyError: '', verifySent: false,
};

// HOME-V3-FOLLOWUP-A-2431 (owner answer 1): the intercom is its own category of the per-person list (was: under "doors")
const intercomOk = (h: HomeHost) => h.d.modules.has('intercom') && canAnywhere('access.read');
const guestsOk = (h: HomeHost) => !!h.pol()?.guests && canAnywhere('access.visitor.invite');
const peopleOk = () => canAnywhere('access.people.read');
const today = (iso: string) => ymdIn(Date.parse(iso)) === ymdIn(Date.now()); // FIX-MH4-2572 (MH4-05): the installation's zone
const missedToday = () => st.calls.filter((c) => c.outcome === 'missed' && today(c.rang_at)).length;
const hh = (n: number) => String((n + 24) % 24).padStart(2, '0') + ':00';
/** FIX-MH5-2573 (MH5-09): how long the door code is valid and when it ends ("3 שעות · עד מחר 02:00"); an end at or before the start is the next day. */
const guestLength = (d: { day: 'today' | 'tom'; from: number; to: number }) => {
  const n = guestHours(d);
  if (n >= 24) return tr('שעת ההתחלה ושעת הסיום זהות');
  const end = d.to > d.from ? tr('עד {t}', { t: hh(d.to) }) : d.day === 'tom' ? tr('עד מחרתיים {t}', { t: hh(d.to) }) : tr('עד מחר {t}', { t: hh(d.to) });
  return `${n === 1 ? tr('שעה אחת') : tr('{n} שעות', { n })} · ${end}`;
};
const dm = (iso: string | null) => (iso ? new Date(iso).toLocaleString(uiLocale(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: homeZone() }) : '');

async function loadCalls(h: HomeHost) {
  try {
    st.calls = (await getCallLog(null, 40)).calls;
  } catch {
    st.calls = [];
  }
  st.callsLoaded = true;
  h.requestUpdate();
}

async function loadGuests(h: HomeHost) {
  if (!guestsOk(h)) { st.guestsOn = false; st.guestsLoaded = true; return; }
  try {
    const [v, d] = await Promise.all([get<{ visitors: Visitor[] }>('access/visitors?mine=true'), get<V3Wire.GuestDoors>('home/guest-doors')]);
    st.guests = v.visitors.filter((g) => g.own);
    st.doors = d.doors;
    st.guestsOn = true;
  } catch {
    st.guestsOn = false; // 404 = the visitor invitations are off for this installation, or the person is not marked
  }
  st.guestsLoaded = true;
  h.requestUpdate();
}

async function loadPeople(h: HomeHost) {
  if (!peopleOk()) return;
  try {
    st.people = (await get<{ people: { records?: Person[] } | null }>('intercom/people?limit=100&sort=name')).people?.records ?? [];
    st.peopleError = '';
  } catch {
    st.people = [];
    st.peopleError = tr('הרשימה לא זמינה כרגע.');
  }
  st.peopleLoaded = true;
  h.requestUpdate();
}

const numbered = (n: number) => fill(ict().banner.doorNumber, { n });
const doorId = (d: GuestDoor) => `${d.station_id}#${d.relay}`;
/** What the screen calls each door of `st.doors`, by its id. */
const doorNames = () => { const names = guestDoorLabels(st.doors, numbered); return new Map(st.doors.map((d, i) => [doorId(d), names[i]])); };
/** The doors of an invitation in the words they were chosen by. A door that is not offered any more: the number of its lock and its station. */
const doorsOf = (g: Visitor, names: Map<string, string>) => g.doors
  .flatMap((x) => (x.relays.length ? x.relays.map((r) => names.get(`${x.station_id}#${r}`) ?? [numbered(r), x.name].filter(Boolean).join(' · ')) : [x.name])).join(', ');

/** SMALL-FINDINGS-2810: up to this many doors are keys on the invitation itself; more open a list. */
const DOOR_KEYS = 3;
const DOOR_ROWS = 4;
const doorsPerPage = (h: HomeHost) => (h.phone ? DOOR_ROWS : 2 * DOOR_ROWS);
/** The doors whose words hold every word of the search. */
const foundDoors = (names: Map<string, string>) => {
  const words = st.find.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return st.doors.filter((d) => { const text = `${names.get(doorId(d))} ${d.station_name}`.toLocaleLowerCase(); return words.every((w) => text.includes(w)); });
};
const doorCount = (n: number) => (n === 0 ? tr('אין דלתות') : n === 1 ? tr('דלת אחת') : tr('{n} דלתות', { n }));

function tabs(): [string, string][] {
  return [['calls', tr('שיחות')], ...(st.guestsOn ? [['guests', tr('אורחים')] as [string, string]] : []), ...(peopleOk() ? [['people', tr('מי נכנס')] as [string, string]] : [])];
}

registerMoreTile({
  id: 'intercom',
  order: 30,
  href: 'intercom',
  label: tr('אינטרקום'),
  icon: 'phone',
  visible: (h) => intercomOk(h),
  warm: (h) => void loadCalls(h),
  line: () => {
    const m = missedToday();
    if (!st.callsLoaded) return { text: tr('שיחות ואורחים') };
    return m ? { text: m === 1 ? tr('שיחה אחת לא נענתה') : tr('{m} שיחות לא נענו', { m }), tone: 'warn', badge: m } : { text: tr('אין שיחות שלא נענו') };
  },
});

registerScreen((h: HomeHost) => {
  const ovl = (kind: string, extra: Record<string, unknown> = {}): ExtOvl => ({ type: 'ext', mod: 'intercom', kind, ...extra });
  const setDraft = (patch: Partial<Draft>) => { if (st.draft) { st.draft = { ...st.draft, ...patch }; h.requestUpdate(); } };
  /** The other step of the sheet: the control that had the focus is gone with the step before, so after a key the focus goes to `focus`. */
  const toStep = (kind: 'guestNew' | 'guestDoors', focus: string, key: boolean) => {
    h.ovl = ovl(kind);
    if (key) void h.updateComplete.then(() => h.renderRoot.querySelector<HTMLElement>(focus)?.focus());
  };
  const toForm = (key: boolean) => toStep('guestNew', '[data-act="guestDoors"]', key);
  return {
    id: 'intercom',
    names: ['intercom'],
    enter(_n, arg) {
      if (arg === 'guests' || arg === 'people' || arg === 'calls') st.tab = arg;
      void loadCalls(h);
      void loadGuests(h);
      if (peopleOk()) void loadPeople(h);
    },
    acts: {
      icTab(el) {
        st.tab = (el.dataset.v as typeof st.tab) ?? 'calls';
        history.replaceState(null, '', '#/home/intercom/' + st.tab);
        h.requestUpdate();
      },
      icTalk() {
        h.a_talk();
      },
      guestNew() {
        st.draft = { name: '', phone: '', door: st.doors[0] ? doorId(st.doors[0]) : '', day: 'today', ...guestDefaultHours(serverNow()), busy: false, error: '' };
        h.ovl = ovl('guestNew');
      },
      guestDoor(el) {
        setDraft({ door: el.dataset.v ?? '' });
        if (h.ovl?.type === 'ext' && h.ovl.kind === 'guestDoors') toForm(el.matches(':focus-visible'));
      },
      guestDoors(el) {
        st.find = '';
        const at = st.doors.findIndex((d) => doorId(d) === st.draft?.door);
        h.page = { ...h.page, gdoor: Math.floor(Math.max(0, at) / doorsPerPage(h)) };
        toStep('guestDoors', at < 0 ? '[data-act="guestDoor"]' : '[data-act="guestDoor"][aria-pressed="true"]', el.matches(':focus-visible'));
      },
      guestDay(el) { setDraft({ day: el.dataset.v === 'tom' ? 'tom' : 'today' }); },
      guestStep(el) {
        const d = st.draft;
        if (!d) return;
        const k = el.dataset.k === 'to' ? 'to' : 'from';
        setDraft({ [k]: Math.max(0, Math.min(23, d[k] + +(el.dataset.d ?? 0))) } as Partial<Draft>);
      },
      guestSave() {
        const d = st.draft;
        if (!d || d.busy) return;
        const name = d.name.trim();
        const phone = d.phone.replace(/[^\d+]/g, '');
        if (!name) return setDraft({ error: tr('כתבו את שם האורח.') });
        if (phone.replace(/\D/g, '').length < 9) return setDraft({ error: tr('כתבו את מספר הטלפון של האורח. אליו יישלח הקוד.') });
        const [sid, relay] = d.door.split('#');
        if (!sid) return setDraft({ error: tr('בחרו דלת.') });
        // FIX-MH5-2573 (MH5-09): the same hour as start and end is a 24-hour door code - never sent by accident
        if (guestHours(d) >= 24) return setDraft({ error: tr('שעת ההתחלה ושעת הסיום זהות - זה קוד לדלת ל-24 שעות. בחרו שעת סיום אחרת.') });
        const w = guestWindow(d, serverNow());
        if (!w) return setDraft({ error: tr('השעות שבחרתם כבר עברו. בחרו שעות מאוחרות יותר, או מחר.') });
        setDraft({ busy: true, error: '' });
        void post<{ visitor: Visitor }>('access/visitors', { visitor_name: name, phone, doors: { [sid]: [+relay] }, valid_from: w.from, valid_until: w.until, purpose: 'guest', client_request_id: commandId() })
          .then((r) => {
            st.draft = null;
            st.guests = [r.visitor, ...st.guests.filter((g) => g.id !== r.visitor.id)];
            h.page = { ...h.page, gst: 0 };
            st.verifyCode = ''; st.verifyError = ''; st.verifySent = false;
            h.ovl = ovl('guestShow', { id: r.visitor.id });
          })
          .catch((err) => setDraft({ busy: false, error: err instanceof ApiError && err.status === 403 ? tr('אין הרשאה להזמין אורח לדלת הזו.') : describeError(err) }));
      },
      guestShow(el) {
        st.verifyCode = ''; st.verifyError = ''; st.verifySent = false;
        h.ovl = ovl('guestShow', { id: el.dataset.id });
      },
      guestVerifySend(el) {
        void post(`access/visitors/${encodeURIComponent(el.dataset.id ?? '')}/verify/send`)
          .then(() => { st.verifySent = true; st.verifyError = ''; h.requestUpdate(); })
          .catch((err) => { st.verifyError = describeError(err); h.requestUpdate(); });
      },
      guestVerifyCheck(el) {
        const id = el.dataset.id ?? '';
        if (!st.verifyCode.trim()) return;
        void post<{ visitor: Visitor }>(`access/visitors/${encodeURIComponent(id)}/verify/check`, { code: st.verifyCode.trim() })
          .then((r) => { st.guests = st.guests.map((g) => (g.id === id ? r.visitor : g)); h.ovl = null; h.toast(tr('המספר אומת. הקוד יישלח לטלפון של האורח בזמן שבחרתם.')); })
          .catch(() => { st.verifyError = tr('הקוד לא נכון. בקשו מהאורח לבדוק שוב.'); h.requestUpdate(); });
      },
      guestDelAsk(el) {
        const g = st.guests.find((x) => x.id === el.dataset.id);
        if (!g) return;
        h.ovl = { type: 'ask', title: tr('לבטל את ההזמנה של {v1}?', { v1: g.visitor.name ?? tr('האורח') }), text: tr('הקוד יפסיק לעבוד מיד.'), yes: tr('כן, בטל'), run: () => {
          void del(`access/visitors/${encodeURIComponent(g.id)}`).then(() => { void loadGuests(h); h.toast(tr('ההזמנה בוטלה. הקוד כבר לא פותח את הדלת.')); }).catch((err) => h.toast(describeError(err)));
        } };
      },
    },
    stepBack(o, key) {
      if (o.kind !== 'guestDoors') return false;
      toForm(key);
      return true;
    },
    ovl(o) {
      const x = html`<button class="rb" data-act="close" aria-label="${tr('סגור')}">${hi('x')}</button>`;
      const scrim = html`<div class="hscrim" data-act="close"></div>`;
      const names = doorNames();
      // one sheet for the invitation and for the list of its doors: it stays in place while its step changes
      const sheet = (label: string, body: unknown) => html`${scrim}<section class="sheet dialog wide v3" role="dialog" aria-modal="true" aria-label=${label} ?data-home-guest-new=${o.kind === 'guestNew'} ?data-home-guest-doors=${o.kind === 'guestDoors'}>${body}</section>`;
      if (o.kind === 'guestDoors' && st.draft) {
        const [chosen, per, found] = [st.draft.door, doorsPerPage(h), foundDoors(names)];
        const pg = paged(found, per, h.pg('gdoor'));
        const many = st.doors.length > per;
        const rows = many ? DOOR_ROWS : Math.ceil(st.doors.length / (per / DOOR_ROWS));
        return sheet(tr('איזו דלת'), html`<header class="menu-h">${hi('door')}<span class="mh-t"><b>${tr('איזו דלת')}</b><span class="muted" role="status">${doorCount(found.length)}</span></span><button class="rb" data-act="close" aria-label="${tr('חזרה להזמנה')}">${hi('back', 'flip')}</button></header>
          ${many ? html`<input class="inp" data-home-door-search aria-label="${tr('חיפוש דלת')}" placeholder="${tr('חיפוש לפי שם הדלת או הכניסה')}" autocomplete="off" enterkeyhint="search" maxlength="60" .value=${st.find} @input=${(e: Event) => { st.find = (e.target as HTMLInputElement).value; h.page = { ...h.page, gdoor: 0 }; }}>` : nothing}
          <div class="door-rows" role="group" aria-label="${tr('דלתות')}" style="--door-rows:${rows}">${pg.items.length ? pg.items.map((g) => { const v = doorId(g); return html`<button class="mrow" data-act="guestDoor" data-v=${v} title=${names.get(v)} aria-pressed=${String(chosen === v)}><span class="clamp2">${names.get(v)}</span>${chosen === v ? hi('check') : nothing}</button>`; }) : html`<p class="muted">${tr('אין דלת בשם הזה')}</p>`}</div>
          ${many ? html`<div class="door-pages">${h.pager('gdoor', pg.pages)}</div>` : nothing}`);
      }
      if (o.kind === 'guestNew' && st.draft) {
        const d = st.draft;
        const chosen = names.get(d.door) ?? tr('בחרו דלת.');
        const step = (k: 'from' | 'to', label: string) => html`<span class="stp" role="group" aria-label=${label}><button class="rb" data-act="guestStep" data-k=${k} data-d="-1" aria-label=${label + tr(': פחות')}>${hi('minus')}</button><b class="num">${hh(d[k])}</b><button class="rb" data-act="guestStep" data-k=${k} data-d="1" aria-label=${label + tr(': יותר')}>${hi('plus')}</button></span>`;
        return sheet(tr('הזמנת אורח'), html`<header class="menu-h">${hi('guest')}<span class="mh-t"><b>${tr('הזמנת אורח')}</b><span class="muted">${tr('האורח יקבל לטלפון קוד זמני לדלת')}</span></span>${x}</header>
          <div class="fld2"><label class="fld"><span>${tr('שם האורח')}</span><input class="inp" .value=${d.name} placeholder="${tr('למשל: דנה')}" enterkeyhint="next" maxlength="40" @input=${(e: Event) => { d.name = (e.target as HTMLInputElement).value; }}></label>
          <label class="fld"><span>${tr('הטלפון של האורח')}</span><input class="inp num" type="tel" dir="ltr" inputmode="tel" autocomplete="off" .value=${d.phone} placeholder="05X-XXXXXXX" enterkeyhint="done" maxlength="20" @input=${(e: Event) => { d.phone = (e.target as HTMLInputElement).value; }}></label></div>
          <div class="setrow flat"><span class="sname">${tr('איזו דלת')}${st.doors.length > DOOR_KEYS ? html`<span class="muted">${doorCount(st.doors.length)}</span>` : nothing}</span>${st.doors.length > DOOR_KEYS
            ? html`<button class="hbtn door-of" data-act="guestDoors" title=${chosen} aria-label="${tr('איזו דלת')}: ${chosen}"><span class="clamp2">${chosen}</span>${hi('fwd', 'flip')}</button>`
            : html`<div class="chipset tight">${st.doors.map((g) => { const v = doorId(g); return html`<button class="chip2" data-act="guestDoor" data-v=${v} title=${names.get(v)} aria-pressed=${String(d.door === v)}><span class="clamp1">${names.get(v)}</span></button>`; })}</div>`}</div>
          <div class="setrow flat"><span class="sname">${tr('מתי')}</span>${h.seg('guestDay', [['today', tr('היום')], ['tom', tr('מחר')]], d.day, tr('מתי'))}</div>
          <div class="setrow flat"><span class="hpair"><span class="sname">${tr('משעה')}</span>${step('from', tr('משעה'))}</span><span class="hpair"><span class="sname mid-l">${tr('עד שעה')}</span>${step('to', tr('עד שעה'))}</span></div>
          <p class="muted" data-home-guest-length>${guestLength(d)}</p>
          ${d.error ? html`<p class="muted" data-tone="danger" style="color:var(--ct)" role="alert">${d.error}</p>` : nothing}
          <div class="dlg-acts"><button class="hbtn strong" data-act="guestSave" ?disabled=${d.busy || !st.doors.length}>${tr('צור הזמנה')}</button><button class="hbtn" data-act="close">${tr('ביטול')}</button></div>`);
      }
      if (o.kind === 'guestShow') {
        const g = st.guests.find((k) => k.id === o.id);
        if (!g) return nothing;
        const s = guestState(g);
        const needVerify = s.live && g.state !== 'requested' && !g.confirmed;
        return html`${scrim}<section class="sheet dialog v3 center" role="dialog" aria-modal="true" aria-label="${tr('ההזמנה של האורח')}" data-home-guest-show><span class="dlg-ic">${hi('key')}</span><h2 class="clamp2">${tr('ההזמנה של')} ${g.visitor.name ?? tr('האורח')}</h2>
          <span class="dst" data-tone=${s.tone}><i class="dot"></i><span class="clamp1">${s.text}</span></span><p class="muted clamp2" data-home-guest-door>${doorsOf(g, names)}</p><p class="muted"><span class="num">${dm(g.valid_from)}</span> ${tr('עד')} <span class="num">${dm(g.valid_until)}</span></p>
          ${needVerify ? html`<p class="muted">${tr('לפני שהקוד נשלח, מאמתים את הטלפון של האורח: שולחים לו קוד אימות, והוא מקריא לכם אותו.')}</p>
            ${st.verifySent ? html`<label class="fld"><span>${tr('הקוד שהאורח קיבל')}</span><input class="inp num" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="8" .value=${st.verifyCode} @input=${(e: Event) => { st.verifyCode = (e.target as HTMLInputElement).value.replace(/\D/g, ''); }}></label>` : nothing}
            ${st.verifyError ? html`<p class="muted" data-tone="danger" style="color:var(--ct)" role="alert">${st.verifyError}</p>` : nothing}
            <div class="dlg-acts">${st.verifySent ? html`<button class="hbtn strong" data-act="guestVerifyCheck" data-id=${g.id}>${tr('אישור')}</button>` : html`<button class="hbtn strong" data-act="guestVerifySend" data-id=${g.id}>${hi('phone')}${tr('שלח לאורח קוד אימות')}</button>`}<button class="hbtn" data-act="close">${tr('סגור')}</button></div>`
          : html`<p class="muted">${s.live ? tr('הקוד לדלת נשלח לטלפון של האורח. רק הוא רואה אותו.') : tr('ההזמנה הסתיימה.')}</p><div class="dlg-acts"><button class="hbtn" data-act="close">${tr('סגור')}</button></div>`}</section>`;
      }
      return nothing;
    },
    render(_n, _arg) {
      if (!intercomOk(h)) return html`${h.head(tr('אינטרקום'), '')}${h.empty('lock', tr('המסך הזה לא זמין'), tr('מנהל הבית לא הפעיל אותו עבורך. אפשר לבקש ממנו.'))}`;
      const ts = tabs();
      // a deep link to a tab that is not offered (yet: the guests load after the first paint) shows the calls, without forgetting the tab
      const tab = ts.some(([v]) => v === st.tab) ? st.tab : 'calls';
      const sg = ts.length > 1 ? h.seg('icTab', ts, tab, tr('תצוגה')) : nothing;
      if (tab === 'guests') {
        const [live, names] = [st.guests.filter((g) => guestState(g).live), doorNames()];
        const pg = paged(live, h.phone ? 3 : 4, h.pg('gst'));
        return html`${h.headT(tr('אורחים'), live.length ? tr('קוד זמני לדלת, לשעות שתבחרו') : tr('נותנים לאורח קוד זמני לדלת'), sg, html`${h.pager('gst', pg.pages)}<button class="hbtn strong" data-act="guestNew" ?disabled=${!st.doors.length}>${hi('guest')}<span class="bt">${tr('הזמן אורח')}</span></button>`)}
          <div class="alert-list">${pg.items.length ? pg.items.map((g) => { const s = guestState(g); return html`<div class="tile arow grow" data-guest=${g.id}><span class="ai" data-tone=${s.tone} style="background:var(--cs);color:var(--ct)">${hi('key')}</span><span class="at"><b class="clamp1">${g.visitor.name ?? tr('אורח')}</b><span class="muted clamp2 gw">${doorsOf(g, names)} · <span class="num">${dm(g.valid_from)}</span></span><span class="dst" data-tone=${s.tone}><i class="dot"></i><span class="clamp1">${s.text}</span></span></span><span class="row-acts"><button class="hbtn" data-act="guestShow" data-id=${g.id}>${hi('key')}<span class="bt">${tr('פרטים')}</span></button><button class="rb" data-act="guestDelAsk" data-id=${g.id} aria-label=${tr('בטל את ההזמנה של ') + (g.visitor.name ?? tr('האורח'))}>${hi('del')}</button></span></div>`; })
            : h.empty('guest', st.doors.length ? tr('אין אורחים מוזמנים') : tr('אין דלת שאפשר להזמין אליה'), st.doors.length ? tr('מזמינים אורח, בוחרים דלת ושעות, והוא מקבל קוד זמני לטלפון.') : tr('מנהל הבית צריך לאפשר לך להזמין אורחים לדלת.'))}</div>`;
      }
      if (tab === 'people') {
        const pg = paged(st.people, h.phone ? 4 : 6, h.pg('ppl'));
        const until = (p: Person) => (!p.active ? tr('לא פעיל') : p.valid_until ? tr('עד {v1}', { v1: new Date(p.valid_until).toLocaleDateString(uiLocale(), { day: 'numeric', month: 'numeric', timeZone: homeZone() }) }) : tr('קבוע'));
        const doors = (p: Person) => { const n = p.stations.filter((s) => s.enabled).reduce((a, s) => a + Math.max(1, s.doors.length), 0); return n === 0 ? tr('אין דלתות') : n === 1 ? tr('דלת אחת') : tr('{n} דלתות', { n }); };
        return html`${h.headT(tr('מי יכול להיכנס'), tr('בני הבית ואיזו דלת כל אחד יכול לפתוח'), sg, h.pager('ppl', pg.pages))}
          <div class="card-grid pplg">${!st.peopleLoaded ? html`<div class="empty loading" aria-busy="true">${hi('people')}<h2>${tr('טוענים…')}</h2></div>` : pg.items.length ? pg.items.map((p) => html`<div class=${'tile prow' + (p.active ? '' : ' away')}><span class="av">${(p.display_name || '?').slice(0, 1)}</span><span class="at"><b class="clamp1">${p.display_name}</b><span class="muted clamp1">${until(p)}</span></span><span class="pk"><span class="muted">${tr('נכנס ב')}</span><b class="clamp2">${doors(p)}</b></span></div>`) : h.empty('people', st.peopleError ? tr('הרשימה לא זמינה') : tr('עוד אין אנשים ברשימה'), st.peopleError || tr('מנהל הבית מוסיף אנשים וקודים בממשק המלא.'))}</div><p class="foot-note">${hi('lock')}${tr('הוספת אנשים, קודים ותגים נעשית על ידי מנהל הבית, בממשק המלא.')}</p>`;
      }
      const pg = paged(st.calls, h.phone ? 4 : 8, h.pg('calls'));
      const miss = st.calls.filter((c) => c.outcome === 'missed').length;
      return html`${h.headT(tr('אינטרקום'), !st.callsLoaded ? '' : !st.calls.length ? tr('עוד לא היו שיחות') : miss ? (miss === 1 ? tr('שיחה אחת לא נענתה') : tr('{miss} שיחות לא נענו', { miss })) : tr('כל השיחות נענו'), sg, html`${h.pager('calls', pg.pages)}${h.talkTo ? html`<button class="hbtn" data-act="icTalk">${hi('phone')}<span class="bt">${tr('דבר עם הכניסה')}</span></button>` : nothing}`)}
        <div class="card-grid callg">${pg.items.length ? pg.items.map((v) => { const r = callResult(v); return html`<div class="tile crow" data-call=${v.id}><span class="vp vp-ic">${hi('bell')}</span><span class="at"><b class="clamp1">${tr('צלצול')}</b><span class="muted clamp1">${v.station_name} · <span class="num-r">${relTime(v.rang_at)}</span></span><span class="dst" data-tone=${r.tone}><i class="dot"></i><span class="clamp1">${r.text}</span></span></span></div>`; })
          : h.empty('phone', tr('עוד לא היו שיחות'), tr('כשמישהו יצלצל בדלת, השיחה תופיע כאן.'))}</div>`;
    },
  };
});
