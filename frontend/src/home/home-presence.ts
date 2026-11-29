// HOME-V3-P2-2431: "מי בבית" (mockup v3 `S.presence`). Owner decision (round 27 q4): the household sees each other and each person can
// hide themself - the switch is the person's own, nobody can turn it on for them. GET /home/presence, PUT /home/presence/me. Pages.
import { html, nothing } from 'lit';
import { registerScreen, type HomeHost } from './home-ext';
import { paged } from './home-logic';
import { registerMoreTile } from './more-registry';
import { getPresence, setHidden, type PresenceHome } from './home-p2-api';
import { errText, has, plural, sw, warmFamily, whenText, seen, offScreen } from './home-p2-ui';
import { tr } from '../i18n/msg/home';
import { presenceCounts, presenceLine, presenceOf } from './home-presence-state';

const st: { data: PresenceHome | null; at: number; loading: boolean; error: string } = { data: null, at: 0, loading: false, error: '' };

function load(h: HomeHost, force = false) {
  if (!has('presence') || st.loading || (!force && st.data && Date.now() - st.at < 60_000)) return;
  st.loading = true;
  void getPresence().then((d) => { st.data = d; st.error = ''; st.at = Date.now(); })
    .catch((e) => { st.error = errText(e); })
    .finally(() => { st.loading = false; h.requestUpdate(); });
}

// HOME-V3-AUDITFIX-2437 (audit item 16): the header numbers come from the list itself (the server's home_count is the same count of
// the same list), so they can never disagree with the rows or go negative. FIX-MH5-2573 (MH5-10): a third number, "not known", and
// "nobody is home" only when every person has a recorded exit.
const firstLine = (d: PresenceHome) => {
  const line = presenceLine(d);
  return line === 'home' ? plural(presenceCounts(d).home, tr('אחד בבית'), tr('בבית')) : line === 'unknown' ? tr('לא ידוע מי בבית') : tr('אף אחד לא בבית');
};
const headLine = (d: PresenceHome) => {
  const c = presenceCounts(d);
  return [firstLine(d), ...(c.away ? [plural(c.away, tr('אחד בחוץ'), tr('בחוץ'))] : []), ...(c.unknown ? [plural(c.unknown, tr('אחד לא ידוע'), tr('לא ידועים'))] : [])].join(' · ');
};

registerMoreTile({
  id: 'presence', order: 50, href: 'presence', label: tr('מי בבית'), icon: 'people',
  visible: (h) => seen(h) && has('presence'),
  warm: (h) => load(h),
  line: () => {
    const d = st.data;
    return { text: !d || presenceLine(d) === 'nodata' ? tr('עוד אין נתונים') : firstLine(d) };
  },
});

registerScreen((h: HomeHost) => ({
  id: 'p2presence',
  names: ['presence'],
  enter: () => { warmFamily(h); load(h, true); },
  render() {
    if (!has('presence')) return offScreen(h, tr('מי בבית'));
    if (!st.at && !st.loading && !st.error) load(h); // a deep link: the feature map arrived after enter()
    const d = st.data;
    if (!d) return html`${h.head(tr('מי בבית'), '')}${st.error ? h.empty('x', tr('לא הצלחנו לטעון'), st.error) : h.empty('people', tr('טוענים…'), '')}`;
    const people = d.people;
    const pg = paged(people, h.phone ? 4 : 6, h.pg('pres'));
    const sub = !people.length ? '' : headLine(d);
    return html`${h.head(tr('מי בבית'), sub, h.pager('pres', pg.pages))}
      <div class="card-grid pplg">${pg.items.length ? pg.items.map((p) => {
        const hidden = p.me && d.me_hidden;
        const k = presenceOf(p);
        // audit item 25: today needs no day word ("מאז 07:23"); another day keeps it ("מאז אתמול 22:10"). FIX-MH5-2573 (MH5-10): unknown
        // says when the phone last reported, never "not home"
        const when = (iso: string) => whenText(iso, h.now).replace(/^היום /, '');
        const since = k === null ? (p.seen_at ? tr('דיווח אחרון ') + when(p.seen_at) : '') : p.at ? (k ? tr('מאז ') : tr('יצא ')) + when(p.at) : '';
        return html`<div class=${'tile prow' + (k === true ? '' : ' away')} data-person=${p.me ? 'me' : 'other'} data-presence=${k === null ? 'unknown' : k ? 'home' : 'away'}><span class="av">${(p.name || '?').slice(0, 1)}</span><span class="at"><span class="pn"><b class="clamp1" dir="auto">${p.name}</b>${p.me ? html`<span class="me-mark">${tr('(אני)')}</span>` : nothing}</span>${hidden
          ? html`<span class="muted">${tr('מוסתר מהאחרים')}</span>`
          : html`<span class="dst" data-tone=${k === true ? 'ok' : 'neutral'}><i class="dot"></i><span class="clamp1">${k === true ? tr('בבית') : k === null ? tr('לא ידוע') : tr('לא בבית')}</span></span>`}</span><span class="pk"><span class="muted clamp2 num-r">${since}</span></span></div>`;
      }) : h.empty('people', tr('עוד לא יודעים מי בבית'), tr('כשבני הבית יחברו את הטלפון שלהם, נראה כאן מי בבית.'))}</div>
      <div class="tile setrow me-row"><span class="sname"><b>${tr('להציג אותי לשאר בני הבית')}</b><span class="muted clamp1">${tr('אפשר לכבות בכל רגע. מנהל הבית לא יכול להפעיל את זה במקומך.')}</span></span>${sw(!d.me_hidden, 'p2ShowMe', tr('להציג אותי'))}</div>`;
  },
  acts: {
    p2ShowMe: () => {
      const d = st.data;
      if (!d) return;
      const hide = !d.me_hidden;
      d.me_hidden = hide;
      h.requestUpdate();
      void setHidden(hide).then(() => { h.toast(hide ? tr('הוסתרת משאר בני הבית') : tr('בני הבית רואים אותך שוב')); load(h, true); })
        .catch((e) => { d.me_hidden = !hide; h.toast(errText(e)); h.requestUpdate(); });
    },
  },
}));
