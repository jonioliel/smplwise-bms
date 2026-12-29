// HOME-V3-P2-2431: "יומן" - the family's day and the shared rooms (mockup v3 `S.calendar`, sheets `calNew` / `bookNew`). The calendar
// module's own routes only: GET /calendar/calendars, /calendar/occurrences, /calendar/rooms/day, /me/calendar, POST /calendar/events and
// /calendar/events/{id}/cancel|withdraw - every one checks its own permission (calendar.view / calendar.book and the calendar's role).
// A wall panel locked to its room shows the day (owner decision round 27 q12 "ב") and may ADD an event to the family calendar (owner
// answer 11.11, HOME-V3-FOLLOWUP-B-2431: POST /home/wall/events) - no room booking, no cancel. Lists page; nothing scrolls.
// MULTI-BUILDING-FILTER-2520 (T119 MB-HOME-IFACE step 7): on a multi-building site whose shared rooms sit in two or more buildings, the
// "חדרים משותפים" tab shows one building's rooms (home-list-building.ts: opens on the home's building); a room of the shared building
// shows under every building. "ההזמנות שלי" stays the person's whole list.
import { html, nothing } from 'lit';
import { registerScreen, type ExtOvl, type HomeHost } from './home-ext';
import { hi } from './home-icons';
import { paged } from './home-logic';
import { registerMoreTile } from './more-registry';
import { wallEvent } from './home-fb-api';
import { bookingLook, cancelEvent, createEvent, listCalendars, myCalendar, occurrenceKey, occurrences, roomsDay, type BookingLook, type Calendar, type Occurrence, type PendingRequest, type RoomDay } from './home-p2-api';
import { errText, has, iso, localInstant, plural, stepper, thisWeekDays, timeOf, warmFamily, weekDays, whenText, ymd, seen, offScreen } from './home-p2-ui';
import { tr } from '../i18n/msg/home';
import { keepBuilding, readChosen } from '../components/building-filter-logic';
import { HomeListFilter } from './home-list-building';
import { commandId } from '../api/request-id';
import { newEventDefault } from './home-calendar-defaults';
import { ApiError } from '../api/client';

/** FIX-MH5-2573 (MH5-11): `rid` - the draft's client request id, made when the sheet opens: a second press after a lost answer is the same request. */
interface Draft { title: string; day: string; from: number; to: number; cal: string; room: string; rid: string }
const st: {
  cals: Calendar[]; occ: Occurrence[]; rooms: RoomDay[]; mine: Occurrence[]; pending: PendingRequest[];
  /** LOAD-FAILED-REST-A-2830: why the last read of the rooms / of "my bookings" failed (null: it came); `roomsOf` is the day the rooms are of. */
  roomsErr: unknown; mineErr: unknown; roomsOf: string;
  /** `error`: the last read of the events failed; `no`: it was a refusal. */
  day: string | null; tab: 'day' | 'book'; at: number; loading: boolean; again: boolean; error: string; no: boolean; draft: Draft; busy: boolean; bf: HomeListFilter;
} = { cals: [], occ: [], rooms: [], mine: [], pending: [], roomsErr: null, mineErr: null, roomsOf: '', day: null, tab: 'day', at: 0, loading: false, again: false, error: '', no: false, draft: { title: '', day: '', from: 1080, to: 1140, cal: '', room: '', rid: '' }, busy: false, bf: new HomeListFilter() };

const family = () => st.cals.filter((c) => c.type !== 'room' && c.type !== 'maintenance' && !c.archived);
const bookable = (c: Calendar) => !!c.my_role && ['book', 'edit', 'manage'].includes(c.my_role);
const roomCals = () => st.cals.filter((c) => c.type === 'room' && !c.archived);

const failed = (err: unknown) => ({ err });
const refused = (e: unknown) => e instanceof ApiError && e.status === 403;

const again = () => html`<button class="hbtn" data-act="p2CalAgain" ?disabled=${st.loading}>${tr('נסו שוב')}</button>`;

/** A read of the rooms that failed: what is there stays, but not the hours of another day (they would read as "free now") and not after a refusal. */
function roomsFailed(err: unknown, today: string) {
  st.roomsErr = err ?? new Error();
  if (st.roomsOf !== today || refused(err)) st.rooms = [];
}
function mineFailed(err: unknown) {
  st.mineErr = err ?? new Error();
  if (refused(err)) { st.mine = []; st.pending = []; }
}

function dayFailed(err: unknown) {
  st.error = errText(err);
  st.no = refused(err);
  if (st.no) st.occ = [];
}
/** What the day says after a failed read: a refusal in its own words, and then no button (it cannot help). */
const dayWords = () => (st.no ? st.error : tr('לא הצלחנו לטעון את היומן'));
const dayAgain = () => (st.error && !st.no ? again() : nothing);

/** "Did not load - try again" of one half of the rooms tab; a refusal has its own words and no button. */
const unread = (err: unknown, what: string) => (refused(err) ? html`<p class="muted pb-none" role="status" data-load-failed>${errText(err)}</p>`
  : html`<div class="bar" role="status" data-load-failed><span class="muted">${what}</span>${again()}</div>`);

function load(h: HomeHost, force = false) {
  // FIX-MH5-2573 (MH5-11): a forced read (after a save) asked while another read runs is queued, not dropped - that read may have
  // started before the save and would leave the new event out
  if (has('calendar') && st.loading && force) st.again = true;
  if (!has('calendar') || st.loading || (!force && st.at && Date.now() - st.at < 60_000)) return;
  st.loading = true;
  const now = new Date();
  // HOME-R32-ANSWERS-2438: from the week's first day (the "השבוע" strip) to a week from today (the "הימים הקרובים" strip) - both strips
  // and the switch between them need no second request
  const today0 = localInstant(ymd(now), 0);
  const from = localInstant(thisWeekDays(now)[0][2], 0);
  const to = new Date(today0.getTime() + 7 * 86_400_000);
  void (async () => {
    try {
      st.cals = (await listCalendars()).calendars;
      const fam = family().map((c) => c.id);
      const [o, r, m] = await Promise.all([
        fam.length ? occurrences(iso(from), iso(to), fam).catch(failed) : Promise.resolve({ occurrences: [] as Occurrence[] }),
        has('booking') && roomCals().length ? roomsDay(ymd(now)).catch(failed) : Promise.resolve({ rooms: [] as RoomDay[] }),
        has('booking') && roomCals().length ? myCalendar(iso(now), iso(new Date(now.getTime() + 30 * 86_400_000))).catch(failed) : Promise.resolve({ occurrences: [] as Occurrence[], pending: [] }),
      ]);
      if ('err' in o) dayFailed(o.err); // the events alone: the rooms and the bookings that came are shown
      else {
        st.error = '';
        st.no = false;
        st.occ = o.occurrences.filter((x) => x.state !== 'cancelled').sort((a, b) => a.start.localeCompare(b.start));
        st.at = Date.now();
      }
      if ('err' in r) roomsFailed(r.err, ymd(now));
      else {
        st.roomsErr = null;
        st.rooms = r.rooms;
        st.roomsOf = ymd(now);
        st.bf.set('building_filter' in r ? r.building_filter : null);
      }
      if ('err' in m) mineFailed(m.err);
      else {
        st.mineErr = null;
        const roomIds = new Set(roomCals().map((c) => c.id));
        st.mine = m.occurrences.filter((x) => roomIds.has(x.calendar_id) && x.state !== 'cancelled');
        st.pending = m.pending.filter((x) => roomIds.has(x.calendar_id) && !st.mine.some((y) => y.event_id === x.event_id));
      }
    } catch (e) {
      dayFailed(e);
      if (st.no) st.cals = [];
      roomsFailed(e, ymd(now)); // nothing was read: neither half of the rooms tab may look fresh
      mineFailed(e);
    } finally {
      st.loading = false;
      h.requestUpdate();
      if (st.again) {
        st.again = false;
        load(h, true);
      }
    }
  })();
}

/** HOME-R32-ANSWERS-2438 (owner round 32 Q-HOME-2 a): the strip is seven days from today unless the person chose "השבוע" (kept in their
 * own layout, like the other display choices). */
const weekMode = (h: HomeHost): 'next' | 'week' => (h.myLayout().cal_week === 'week' ? 'week' : 'next');
const stripDays = (h: HomeHost) => (weekMode(h) === 'week' ? thisWeekDays(h.now) : weekDays(h.now));

const calName = (id: string) => st.cals.find((c) => c.id === id)?.name ?? '';
const dayOf = (o: Occurrence) => ymd(new Date(o.start));

/** "free now" / "free until 18:00" / "busy until 21:00" of a shared room today. */
function roomFree(r: RoomDay, now: Date): string {
  const t = now.getTime();
  const open = r.open.length ? r.open : [];
  if (!open.length) return tr('סגור היום');
  const cur = r.entries.find((e) => Date.parse(e.start) <= t && Date.parse(e.end) > t);
  if (cur) return tr('תפוס עד {v1}', { v1: timeOf(cur.end) });
  const next = r.entries.filter((e) => Date.parse(e.start) > t).sort((a, b) => a.start.localeCompare(b.start))[0];
  return next ? tr('פנוי היום עד {v1}', { v1: timeOf(next.start) }) : tr('פנוי עכשיו');
}

registerMoreTile({
  id: 'calendar', order: 55, href: 'calendar', label: tr('יומן'), icon: 'cal',
  visible: (h) => seen(h) && has('calendar'),
  warm: (h) => load(h),
  line: (h) => {
    const now = h.now.getTime();
    const e = st.occ.find((x) => Date.parse(x.start) > now);
    if (!e) return st.error ? { text: dayWords(), chip: html`${tr('לא נטען')}` } : { text: tr('אין אירועים קרובים') };
    const title = e.title ?? tr('אירוע');
    // HOME-V3-AUDITFIX-2437 (audit item 4): a long title does not fit the wall chip - the chip says only the hour, the title keeps it all
    const chip = title.length > 14 ? html`${tr('הבא ב-')}<span class="num">${timeOf(e.start)}</span>` : undefined;
    return { text: html`<span class="num">${timeOf(e.start)}</span> ${title}`, chip, title: `${timeOf(e.start)} ${title}` };
  },
});

function ovlOpen(h: HomeHost, kind: string, extra: Record<string, unknown> = {}) {
  h.ovl = { type: 'ext', mod: 'p2cal', kind, ...extra } as ExtOvl;
}

registerScreen((h: HomeHost) => ({
  id: 'p2cal',
  names: ['calendar'],
  enter: (_n, arg) => { warmFamily(h); if (arg === 'book' || arg === 'day') st.tab = arg; load(h, true); },
  render(_name, arg) {
    if (!has('calendar')) return offScreen(h, tr('יומן'));
    if (!st.at && !st.loading && !st.error) load(h); // a deep link: the feature map arrived after enter()
    const locked = h.kioskLocked();
    const tabs: [string, string][] = [['day', tr('היומן שלנו')], ...(has('booking') && roomCals().length && !locked ? [['book', tr('חדרים משותפים')] as [string, string]] : [])];
    if (arg === 'book' || arg === 'day') st.tab = arg as 'day' | 'book';
    if (!tabs.some((t) => t[0] === st.tab)) st.tab = 'day';
    const sg = tabs.length > 1 ? h.seg('p2CalTab', tabs, st.tab, tr('תצוגה')) : nothing;
    if (st.error && !st.cals.length) return html`${h.headT(tr('יומן'), '', nothing, dayAgain())}${h.empty('x', tr('לא הצלחנו לטעון את היומן'), st.error)}`;
    if (st.tab === 'book') return book(h, sg);
    const days = stripDays(h);
    const today = ymd(h.now);
    const day = st.day && days.some((d) => d[2] === st.day) ? st.day : today;
    const wk = weekMode(h);
    const wkSeg = h.seg('p2CalWeek', [['week', tr('השבוע')], ['next', tr('הימים הקרובים')]], wk, tr('ימים בפס'));
    const list = st.occ.filter((o) => dayOf(o) === day);
    const pg = paged(list, h.phone ? 4 : 6, h.pg('cal'));
    const canNew = family().some(bookable); // HOME-V3-FOLLOWUP-B-2431: a wall panel too (its own route below)
    const d0 = days.find((d) => d[2] === day)!;
    return html`${h.headT(day === today ? tr('היום ביומן') : tr('יום {v1}, {v2} בחודש', { v1: d0[0], v2: d0[1] }), st.error ? html`<span role="status" data-load-failed>${dayWords()}</span>` : list.length ? plural(list.length, tr('אירוע אחד'), tr('אירועים')) : tr('יום פנוי'), html`${sg}${wkSeg}`,
      html`${dayAgain()}${h.pager('cal', pg.pages)}${canNew ? html`<button class="hbtn strong" data-act="p2CalNew">${hi('plus')}<span class="bt">${tr('אירוע חדש')}</span></button>` : nothing}`)}
      <div class="week" role="group" aria-label="${tr('ימי השבוע')}">${days.map(([l, n, s]) => {
        const k = st.occ.filter((o) => dayOf(o) === s).length;
        return html`<button class="wd" data-act="p2CalDay" data-v=${s} aria-pressed=${String(s === day)} data-today=${s === today ? '1' : nothing} data-past=${s < today ? '1' : nothing} aria-label=${tr('יום {l}, {n}, {k} אירועים', { l, n, k })}><span class="wdl">${l}</span><b class="num">${n}</b><span class="wk">${k ? html`<i></i>${k > 1 ? html`<i></i>` : nothing}${k > 2 ? html`<i></i>` : nothing}` : nothing}</span></button>`;
      })}</div>
      <div class="card-grid calg">${pg.items.length ? pg.items.map((e) => html`<div class="tile cev"><span class="ct"><b class="num">${e.all_day ? tr('כל היום') : timeOf(e.start)}</b>${e.all_day ? nothing : html`<span class="muted num">${timeOf(e.end)}</span>`}</span><span class="at"><b class="clamp2">${e.title ?? tr('תפוס')}</b><span class="muted clamp1">${[e.organizer?.name, calName(e.calendar_id)].filter(Boolean).join(' · ')}</span></span></div>`)
        : h.empty(st.error ? 'x' : 'cal', st.loading ? tr('טוענים…') : st.error ? dayWords() : tr('אין אירועים ביום הזה'), canNew ? tr('אפשר להוסיף אירוע בכפתור "אירוע חדש".') : '')}</div>`;
  },
  ovl(o: ExtOvl) {
    if (o.kind === 'bookDel') return bookDelSheet(h, o);
    const dr = st.draft;
    const x = html`<button class="rb" data-act="close" aria-label="${tr('סגור')}">${hi('x')}</button>`;
    const days = weekDays(h.now);
    const bk = o.kind === 'bookNew';
    const room = bk ? st.rooms.find((r) => r.calendar_id === dr.room) : undefined;
    const cals = family().filter(bookable);
    const dayRow = html`<div class="setrow flat"><span class="sname">${tr('יום')}</span><div class="week mini">${days.map(([l, n, s]) => html`<button class="wd" data-act="p2CalPick" data-k="day" data-v=${s} aria-pressed=${String(dr.day === s)}><span class="wdl">${l}</span><b class="num">${n}</b></button>`)}</div></div>`;
    const timeRow = html`<div class="setrow flat"><span class="sname">${tr('משעה')}</span>${stepper('p2CalStp', 'from', dr.from, tr('משעה'))}<span class="sname mid-l">${tr('עד שעה')}</span>${stepper('p2CalStp', 'to', dr.to, tr('עד שעה'))}</div>`;
    return html`<div class="hscrim" data-act="close"></div><section class="sheet dialog wide v3" role="dialog" aria-modal="true" aria-label=${bk ? tr('הזמנת חדר') : tr('אירוע חדש')} data-sheet=${bk ? 'bookNew' : 'calNew'}>
      <header class="menu-h">${hi(bk ? 'door' : 'cal')}<span class="mh-t"><b class="clamp1">${bk ? tr('הזמנת ') + (room?.name ?? '') : tr('אירוע חדש')}</b><span class="muted clamp1">${bk ? (room ? roomFree(room, h.now) : '') : tr('יופיע ביומן של כל המשפחה')}</span></span>${x}</header>
      ${bk ? nothing : html`<label class="fld"><span>${tr('מה')}</span><input class="inp" .value=${dr.title} maxlength="120" placeholder="${tr('למשל: ארוחת ערב')}" enterkeyhint="done" @input=${(e: Event) => { dr.title = (e.target as HTMLInputElement).value; }}></label>`}
      ${dayRow}${timeRow}
      ${!bk && cals.length > 1 ? html`<div class="setrow flat"><span class="sname">${tr('יומן')}</span>${h.seg('p2CalCal', cals.slice(0, 3).map((c) => [c.id, c.name] as [string, string]), dr.cal, tr('יומן'))}</div>` : nothing}
      <div class="dlg-acts"><button class="hbtn strong" data-act="p2CalSave" ?disabled=${st.busy}>${bk ? tr('שלח בקשה') : tr('שמור')}</button><button class="hbtn" data-act="close">${tr('ביטול')}</button></div></section>`;
  },
  acts: {
    p2CalBld: (el) => { st.bf.choose(h.bld, el.dataset.v ?? ''); h.page = { ...h.page, bkR: 0 }; h.requestUpdate(); }, // MULTI-BUILDING-FILTER-2520
    p2CalAgain: () => { load(h, true); h.requestUpdate(); }, // the button is locked while it reads
    p2CalTab: (el) => { st.tab = el.dataset.v as 'day' | 'book'; h.page = { ...h.page, cal: 0 }; h.go('calendar/' + st.tab); },
    p2CalWeek: (el) => { h.saveMyLayout({ cal_week: el.dataset.v === 'week' ? 'week' : 'next' }); h.page = { ...h.page, cal: 0 }; },
    p2CalDay: (el) => { st.day = el.dataset.v ?? null; h.page = { ...h.page, cal: 0 }; h.requestUpdate(); },
    p2CalNew: () => {
      const cals = family().filter(bookable);
      if (!cals.length) return;
      // FIX-MH5-2573 (MH5-11): the next half hour, or tomorrow when today has no hour left - never an hour that has passed
      const today = ymd(h.now);
      const def = newEventDefault(h.now.getHours() * 60 + h.now.getMinutes());
      const tomorrow = new Date(h.now.getFullYear(), h.now.getMonth(), h.now.getDate() + 1, 12);
      const day = st.day && st.day !== today ? st.day : def.plusDays ? ymd(tomorrow) : today;
      const start = day === today || def.plusDays ? def.from : Math.min(22 * 60, def.from);
      st.draft = { title: '', day, from: start, to: start + 60, cal: cals[0].id, room: '', rid: commandId() };
      ovlOpen(h, 'calNew');
    },
    p2BookNew: (el) => {
      st.draft = { title: '', day: ymd(h.now), from: 16 * 60, to: 18 * 60, cal: '', room: el.dataset.id ?? '', rid: commandId() };
      ovlOpen(h, 'bookNew');
    },
    p2CalPick: (el) => { (st.draft as unknown as Record<string, string>)[el.dataset.k ?? ''] = el.dataset.v ?? ''; h.requestUpdate(); },
    p2CalCal: (el) => { st.draft.cal = el.dataset.v ?? ''; h.requestUpdate(); },
    p2CalStp: (el) => {
      const d = st.draft;
      const step = 30 * Number(el.dataset.d);
      if (el.dataset.k === 'from') {
        const len = d.to - d.from;
        d.from = Math.max(0, Math.min(23 * 60 + 30, d.from + step));
        d.to = Math.min(24 * 60, d.from + len);
      } else d.to = Math.max(d.from + 30, Math.min(24 * 60, d.to + step));
      h.requestUpdate();
    },
    p2CalSave: () => {
      const d = st.draft;
      const bk = (h.ovl as ExtOvl | null)?.kind === 'bookNew';
      // the booking's title is saved on the server and read by everyone: it stays Hebrew in every interface language
      const title = bk ? tr('הזמנה: {v}', { v: st.rooms.find((r) => r.calendar_id === d.room)?.name ?? '' }).slice(0, 120) : d.title.trim();
      if (!title) return h.toast(tr('כתבו מה האירוע.'));
      st.busy = true;
      h.requestUpdate();
      const start = iso(localInstant(d.day, d.from));
      const end = iso(localInstant(d.day, d.to));
      // HOME-V3-FOLLOWUP-B-2431: a wall panel's one calendar write is its own route (the module's routes are refused to it)
      // FIX-MH5-2573 (MH5-11): the draft's request id - the same id again answers the first event instead of adding a second one
      const rid = d.rid || (d.rid = commandId());
      void (h.kioskLocked() && !bk ? wallEvent({ calendar_id: d.cal || undefined, title, start, end, client_request_id: rid }) : createEvent({ calendar_id: bk ? d.room : d.cal, kind: bk ? 'booking' : 'event', title, start, end, client_request_id: rid }))
        .then((r) => {
          h.ovl = null;
          h.toast(bk ? (r.state === 'pending' ? tr('הבקשה נשלחה. ב"ההזמנות שלי" רואים אם אושרה.') : tr('החדר הוזמן')) : tr('האירוע נוסף ליומן'));
          st.day = d.day;
          load(h, true);
        })
        .catch((e) => h.toast(errText(e)))
        .finally(() => { st.busy = false; h.requestUpdate(); });
    },
    p2BookDel: (el) => {
      // SCR-04: a row of "my bookings" is one DATE (every date of a series has the same event_id): it is found by its occurrence id,
      // a pending request (no occurrence yet) by its event id; SCREENS-FIX-B2-2520: its withdrawal sends the request's revision
      const id = el.dataset.id ?? '';
      const oid = el.dataset.oid ?? '';
      const m = oid ? st.mine.find((x) => x.occurrence_id === oid) : undefined;
      const p = m ? undefined : st.pending.find((x) => x.event_id === id);
      if (!m && !p) return;
      // one date of a confirmed series: "only this date" or, chosen explicitly, "the whole series"
      if (m && m.state !== 'pending' && m.recurring) return ovlOpen(h, 'bookDel', { oid });
      const name = calName(m?.calendar_id ?? p?.calendar_id ?? '');
      const when = whenText(m?.start ?? p?.start, h.now);
      h.ovl = {
        type: 'ask', title: tr('לבטל את ההזמנה של {name}?', { name }), text: when, yes: tr('כן, בטל'),
        run: () => void cancelEvent(m?.event_id ?? id, m ? m.state : 'pending', m ? m.revision : p?.revision).then(() => { h.toast(tr('ההזמנה בוטלה')); load(h, true); }).catch((e) => h.toast(errText(e))),
      };
    },
    p2BookDelGo: (el) => {
      const o = h.ovl as ExtOvl | null;
      const m = o?.kind === 'bookDel' ? st.mine.find((x) => x.occurrence_id === o.oid) : undefined;
      if (!m) return;
      const series = el.dataset.v === 'series';
      const key = series ? null : occurrenceKey(m);
      if (!series && !key) return; // never the whole series by default
      h.ovl = null;
      void cancelEvent(m.event_id, m.state, m.revision, key, series)
        .then(() => { h.toast(series ? tr('הסדרה בוטלה') : tr('המועד בוטל')); load(h, true); })
        .catch((e) => h.toast(errText(e)));
    },
  },
}));

/** SCR-04: cancelling one date of a series - the dialog names THAT date; "only this date" first, "the whole series" only as its own choice
 * (a row without a usable date key offers the series alone, never silently). */
function bookDelSheet(h: HomeHost, o: ExtOvl) {
  const m = st.mine.find((x) => x.occurrence_id === o.oid);
  if (!m) return nothing;
  const key = occurrenceKey(m);
  const title = tr('לבטל את ההזמנה של {name}?', { name: calName(m.calendar_id) });
  return html`<div class="hscrim" data-act="close"></div><section class="sheet dialog" role="alertdialog" aria-modal="true" aria-label=${title} data-sheet="bookDel"><span class="dlg-ic">${hi('check')}</span><h2 class="clamp2">${title}</h2><p class="muted" data-bookdel-when>${whenText(m.start, h.now)} · ${tr('הזמנה חוזרת')}</p>
    <div class="dlg-acts ${key ? 'three' : ''}">${key ? html`<button class="hbtn strong" data-act="p2BookDelGo" data-v="one">${tr('רק המועד הזה')}</button>` : nothing}<button class="hbtn" data-act="p2BookDelGo" data-v="series">${tr('כל הסדרה')}</button><button class="hbtn" data-act="close">${tr('ביטול')}</button></div></section>`;
}

/** SCR-34: the state line of one of "my bookings" (a displaced booking is not "approved": the room was taken for maintenance). */
const LOOK_TEXT: Record<BookingLook, () => string> = {
  confirmed: () => tr('מאושר'), pending: () => tr('מחכה לאישור'), displaced: () => tr('נדחקה בגלל תחזוקה'), done: () => tr('הסתיימה'), unknown: () => tr('מצב לא ידוע'),
};
function bookState(state: string) {
  const b = bookingLook(state);
  return html`<span class="dst" data-tone=${b.tone} data-bk-state=${b.look}><i class="dot"></i><span class="clamp1">${LOOK_TEXT[b.look]()}</span></span>`;
}

function book(h: HomeHost, sg: unknown) {
  // MULTI-BUILDING-FILTER-2520: the chosen building's rooms (the book tab is never drawn on a locked wall panel)
  const b = st.bf.value(h.bld, h.kioskLocked(), readChosen());
  const bSeg = st.bf.drawn(h.kioskLocked()) ? h.seg('p2CalBld', st.bf.keys(tr('כל הבניינים')), b, tr('בניין')) : nothing;
  const pr = paged(keepBuilding(st.rooms, b), (h.phone ? 2 : 4) - (st.roomsErr ? 1 : 0), h.pg('bkR')); // the row "did not load" takes the place of one: nothing scrolls here
  const mine = [
    ...st.mine.map((m) => ({ id: m.event_id, oid: m.occurrence_id, cal: m.calendar_id, start: m.start, end: m.end, state: m.state })),
    ...st.pending.map((p) => ({ id: p.event_id, oid: '', cal: p.calendar_id, start: p.start, end: p.end, state: 'pending' })),
  ].sort((a, b) => a.start.localeCompare(b.start));
  const pm = paged(mine, (h.phone ? 2 : 3) - (st.mineErr ? 1 : 0), h.pg('bkM'));
  // on a phone the buildings take their own row under the tabs (two segmented rows side by side would not fit 390 px)
  return html`${h.headT(tr('חדרים משותפים'), tr('מזמינים חדר לשעות שנוח לכם'), html`${sg}${h.phone ? nothing : bSeg}`)}${h.phone && bSeg !== nothing ? html`<div class="bar tabsrow" data-bld-row>${bSeg}</div>` : nothing}
    <div class="doors-body bk"><section class="door-list" aria-label="${tr('חדרים')}">${st.roomsErr ? unread(st.roomsErr, tr('החדרים לא נטענו')) : nothing}${pr.items.length ? pr.items.map((r) => html`<div class="tile arow"><span class="ai">${hi('door')}</span><span class="at"><b class="clamp1">${r.name}</b><span class="muted clamp1">${roomFree(r, h.now)}</span></span><button class="hbtn" data-act="p2BookNew" data-id=${r.calendar_id}>${tr('הזמן')}</button></div>`)
      : st.roomsErr ? nothing : h.empty('door', st.loading ? tr('טוענים…') : tr('אין חדרים להזמנה'), tr('כשיוגדרו חדרים משותפים, אפשר יהיה להזמין אותם מכאן.'))}${h.pager('bkR', pr.pages)}</section>
      <section class="tile pane" aria-label="${tr('ההזמנות שלי')}"><div class="bar"><h2>${tr('ההזמנות שלי')}</h2>${h.pager('bkM', pm.pages)}</div>${st.mineErr ? unread(st.mineErr, tr('ההזמנות לא נטענו')) : nothing}${pm.items.length ? pm.items.map((m) => html`<div class="vrow bkm"><span class="at"><b class="clamp1">${calName(m.cal)}</b><span class="muted clamp1">${whenText(m.start, h.now)} ${tr('עד')} ${timeOf(m.end)}</span>${bookState(m.state)}</span><button class="rb" data-act="p2BookDel" data-id=${m.id} data-oid=${m.oid || nothing} aria-label="${tr('בטל את ההזמנה')}">${hi('del')}</button></div>`)
        : st.mineErr ? nothing : html`<p class="muted pb-none">${tr('עוד לא הזמנתם חדר.')}</p>`}</section></div>`;
}

