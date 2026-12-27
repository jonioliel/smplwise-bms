// HOME-V3-P1-2430: the home diary ("יומן הבית", mockup v3 `S.events`): what happened at home in simple words - movement and people at
// the cameras, doors, the doorbell - newest first, paged, with "watch the recording" where the person may play it. Existing routes only:
// GET /events (read-only for a home-only person) and GET /intercom/calls. Technical events (system, storage, coverage) stay in the full
// interface; rules, review and search are not offered here.
import { html, nothing } from 'lit';
import { registerScreen, type HomeHost } from './home-ext';
import { hi } from './home-icons';
import { paged } from './home-logic';
import { relTime } from './home-api';
import { registerMoreTile } from './more-registry';
import { listEvents } from '../api/events';
import { getCallLog } from '../api/intercom-calls';
import { canAnywhere } from '../api/session';
import { diaryWord } from './home-v3-words';
import { playbackHref } from './home-recordings';
import { alarmChangeText, alarmLogOk, getAlarmLog } from './home-gaps-alarm'; // HOME-V3-GAPS-2436: the "אזעקה" filter
import { tr } from '../i18n/msg/home';
import { isoZ } from '../api/day-format';
import { ymdIn } from './home-zone';

interface Row { id: string; at: string; text: string; icon: string; kind: 'cam' | 'door' | 'alarm'; cam: string | null; panel?: string }

/** `partial` (FIX-MH4-2572, MH4-08): the sources whose read failed while the rest loaded - said in the sub-line, never a silently shorter diary */
const st: { rows: Row[]; tab: 'all' | 'cam' | 'door' | 'alarm'; loaded: boolean; loading: boolean; error: string; at: number; alarm: boolean; partial: string[] } = { rows: [], tab: 'all', alarm: false, loaded: false, loading: false, error: '', at: 0, partial: [] };

// HOME-V3-FOLLOWUP-A-2431 (owner answer 1): the house log is its own category of the per-person list
export const diaryOk = (h: HomeHost) => h.d.modules.has('log') && (canAnywhere('events.read') || (h.d.modules.has('doors') && canAnywhere('access.read')));

async function load(h: HomeHost, force = false) {
  if (st.loading || (!force && st.loaded && Date.now() - st.at < 60_000)) return;
  st.loading = true;
  const from = isoZ(Date.now() - 7 * 86_400_000);
  const to = isoZ(Date.now() + 60_000);
  const [evs, calls, alarm] = await Promise.all([
    canAnywhere('events.read') ? listEvents({ from, to, limit: 200 }).then((r) => r.events).catch(() => null) : Promise.resolve([]),
    h.d.modules.has('doors') && canAnywhere('access.read') ? getCallLog(null, 40).then((p) => p.calls).catch(() => null) : Promise.resolve([]),
    alarmLogOk(h) ? getAlarmLog().then((r) => r.items).catch(() => null) : Promise.resolve([]),
  ]);
  const rows: Row[] = [];
  for (const e of evs ?? []) {
    const w = diaryWord(e.type, e.camera_name ?? null);
    if (w) rows.push({ id: 'e' + e.id, at: e.occurred_at, text: w.text, icon: w.icon, kind: w.kind, cam: e.camera_id });
  }
  for (const c of calls ?? []) rows.push({ id: 'c' + c.id, at: c.rang_at, text: tr('צלצול ב{v1}', { v1: c.station_name || tr('כניסה') }), icon: 'bell', kind: 'door', cam: null });
  for (const a of alarm ?? []) rows.push({ id: 'a' + a.panel + a.at, at: a.at, text: alarmChangeText(a), icon: 'shield', kind: 'alarm', cam: null, panel: a.panel });
  st.alarm = alarm === null ? st.alarm : alarm.length > 0;
  rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  st.rows = rows;
  st.error = evs === null && !calls?.length && !alarm?.length ? tr('לא הצלחנו לטעון את היומן. נסו שוב בעוד רגע.') : '';
  st.partial = st.error ? [] : [evs === null ? tr('מצלמות ודלתות') : '', calls === null ? tr('צלצולים') : '', alarm === null ? tr('אזעקה') : ''].filter(Boolean);
  st.loaded = true;
  st.loading = false;
  st.at = Date.now();
  h.requestUpdate();
}

const todayCount = () => {
  const d = ymdIn(Date.now()); // FIX-MH4-2572 (MH4-05): "today" in the installation's zone
  return st.rows.filter((r) => ymdIn(Date.parse(r.at)) === d).length;
};

registerMoreTile({
  id: 'events',
  order: 20,
  href: 'events',
  label: tr('יומן הבית'),
  icon: 'list',
  visible: (h) => diaryOk(h),
  warm: (h) => void load(h),
  line: () => {
    if (!st.loaded) return { text: tr('מה קרה בבית') };
    if (st.error) return { text: tr('היומן לא זמין כרגע') };
    const n = todayCount();
    if (!n && st.partial.length) return { text: tr('מה קרה בבית') }; // a part was not read: nobody can say the day was quiet
    return { text: n === 0 ? tr('שקט היום') : n === 1 ? tr('אירוע אחד היום') : tr('{n} אירועים היום', { n }) };
  },
});

registerScreen((h: HomeHost) => ({
  id: 'diary',
  names: ['events'],
  enter() {
    void load(h, true);
  },
  acts: {
    evTab(el) {
      st.tab = (el.dataset.v as typeof st.tab) ?? 'all';
      h.page = { ...h.page, ev: 0 };
      h.requestUpdate();
    },
    evWatch(el) {
      h.go(playbackHref(el.dataset.cam ?? '', new Date(Date.parse(el.dataset.at ?? '') - 5000)));
    },
  },
  render() {
    if (!diaryOk(h)) return html`${h.head(tr('יומן הבית'), '')}${h.empty('lock', tr('המסך הזה לא זמין'), tr('מנהל הבית לא הפעיל אותו עבורך. אפשר לבקש ממנו.'))}`;
    const list = st.rows.filter((r) => st.tab === 'all' || r.kind === st.tab);
    const pg = paged(list, h.phone ? 5 : 8, h.pg('ev'));
    const n = todayCount();
    const watch = h.recOk();
    // HOME-V3-GAPS-2436: "אזעקה" (mockup) when the person may view an alarm and the alarm category is on
    const showAlarm = alarmLogOk(h) && (st.alarm || h.panels.length > 0);
    if (!showAlarm && st.tab === 'alarm') st.tab = 'all';
    const tabs = h.seg('evTab', [['all', tr('הכל')], ['door', tr('דלתות')], ['cam', tr('מצלמות')], ...(showAlarm ? [['alarm', tr('אזעקה')] as [string, string]] : [])], st.tab, tr('סינון'));
    const panelName = (id?: string) => (h.panels.length > 1 ? h.panels.find((p) => p.entity_id === id)?.name ?? '' : '');
    const sub = !st.loaded ? '' : st.partial.length ? html`<span data-diary-partial>${tr('חלק מהיומן לא נטען ({parts}). נסו שוב בעוד רגע.', { parts: st.partial.join(', ') })}</span>` : n ? (n === 1 ? tr('אירוע אחד היום') : tr('{n} אירועים היום', { n })) : tr('לא קרה שום דבר מיוחד היום');
    return html`${h.headT(tr('יומן הבית'), sub, tabs, h.pager('ev', pg.pages))}
      <div class="card-grid evg">${!st.loaded ? html`<div class="empty loading" aria-busy="true">${hi('list')}<h2>${tr('טוענים…')}</h2></div>` : st.error ? h.empty('list', tr('היומן לא זמין כרגע'), st.error) : pg.items.length ? pg.items.map((e) => html`<div class="tile evrow" data-diary=${e.kind}><span class="ai">${hi(e.icon)}</span><span class="at"><b class="clamp2">${e.text}</b><span class="muted num-r">${relTime(e.at)}${e.kind === 'alarm' && panelName(e.panel) ? ' · ' + panelName(e.panel) : ''}</span></span>${e.cam && watch ? html`<button class="rb" data-act="evWatch" data-cam=${e.cam} data-at=${e.at} aria-label="${tr('צפה בהקלטה')}">${hi('play')}</button>` : nothing}</div>`) : h.empty('list', tr('אין אירועים להצגה'), tr('כשמשהו יקרה בבית, דלת שנפתחה או תנועה במצלמה, הוא יופיע כאן.'))}</div>`;
  },
}));
