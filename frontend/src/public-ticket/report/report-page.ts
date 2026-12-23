/**
 * MOCKUP-2820 (for the owner's approval; nothing is sent): what a phone shows after scanning a report sticker (`#s.<token>`). The sticker
 * names the equipment and its place, so the person only says what happened. The page knows nothing else: no name, no list of requests,
 * no other equipment. Built from the public page's own parts. `?view=` (form | known | sent | many | off), `?what=` (elevator | gate).
 */
import './report.css';
import { brandMark } from '../brand';
import { h, icon } from '../dom';
import { centerScreen, langPicker, themeToggle } from '../page-frame';
import { RTL, text, type Key, type Lang } from '../strings';
import { applyMode, resolveMode, storedChoice, storedServerMode, type ThemeMode } from '../theme';
import { rt, type ReportKey } from './report-text';

type View = 'form' | 'known' | 'sent' | 'many' | 'off';
const FAULTS: Record<'elevator' | 'gate', readonly ReportKey[]> = {
  elevator: ['no_come', 'between', 'door', 'noise', 'light', 'other'],
  gate: ['no_open', 'no_close', 'slow', 'noise', 'hit', 'other'],
};

export function mountReport(o: { root: HTMLElement; lang: Lang; query: URLSearchParams }): void {
  let lang = o.lang;
  let theme: ThemeMode = resolveMode(storedChoice(), storedServerMode());
  let view = (o.query.get('view') ?? 'form') as View;
  const what = o.query.get('what') === 'gate' ? 'gate' : 'elevator';
  let fault = (o.query.get('fault') ?? '') as ReportKey | '';
  let photo = o.query.has('photo');
  let note = '';
  const t = (k: ReportKey) => rt(lang, k);
  const frame = (k: string) => text(lang, k as Key, {}, null);
  const go = (v: View) => { view = v; draw(); };

  const top = () => h('header', { class: 'top' }, h('div', { class: 'brand' }, brandMark(t('org'), null), h('div', { class: 'who' }, h('div', { class: 'org' }, t('org')))),
    h('div', { class: 'tools' }, themeToggle(theme, frame, (c) => { theme = c; applyMode(c); draw(); }), langPicker(lang, frame, (l) => { lang = l; draw(); })));
  const call = () => h('button', { class: 'btn', attrs: { type: 'button' } }, icon('phone'), t('call'));
  const thing = () => h('section', { class: 'card thing' }, h('div', { class: 'mark' }, icon(what === 'gate' ? 'out' : 'updown')), h('h1', { class: 'title' }, t(what)), h('div', { class: 'where' }, icon('pin'), h('span', null, t(what === 'gate' ? 'gateAt' : 'elevatorAt'))));

  function form(): HTMLElement {
    const send = h('button', { class: 'btn primary', attrs: { type: 'button', disabled: !fault, 'data-report-send': true }, on: { click: () => go(fault === 'no_come' ? 'known' : 'sent') } }, fault ? icon('send') : null, fault ? t('send') : t('pick'));
    const details = h('input', { class: 'input', attrs: { id: 'r-note', maxlength: 300, placeholder: t('detailsPh') }, on: { input: (e) => { note = (e.target as HTMLInputElement).value; } } });
    details.value = note;
    return h('div', { class: 'page' }, top(), h('main', { class: 'col' }, thing(),
      h('div', { class: 'urgent', attrs: { role: 'note' } }, h('span', null, t(what === 'gate' ? 'trapped' : 'stuck')), call()),
      h('section', { class: 'card' }, h('h2', null, t('what')),
        h('div', { class: 'faults', attrs: { role: 'group', 'aria-label': t('what') } }, ...FAULTS[what].map((f) => h('button', { class: 'btn', attrs: { type: 'button', 'aria-pressed': String(fault === f), 'data-fault': f }, on: { click: () => { fault = f; draw(); } } }, t(f))))),
      h('section', { class: 'card more' },
        h('div', { class: 'field' }, h('label', { attrs: { for: 'r-note' } }, t('details')), h('div', { class: 'row' }, details,
          h('button', { class: 'btn cam', attrs: { type: 'button' }, on: { click: () => { photo = true; draw(); } } }, icon('camera'), t('photo')))),
        photo ? h('p', { class: 'note-ok' }, icon('image'), t('photoOn'), h('button', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: () => { photo = false; draw(); } } }, t('photoDrop'))) : null,
        h('div', { class: 'field' }, h('label', { attrs: { for: 'r-phone' } }, t('phone')), h('input', { class: 'input', attrs: { id: 'r-phone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', dir: 'ltr', maxlength: 20, placeholder: t('phonePh') } })),
        // a field no person sees: what a robot fills in is thrown away
        h('label', { class: 'trap', attrs: { 'aria-hidden': 'true' } }, 'web', h('input', { attrs: { tabindex: -1, autocomplete: 'off' } })))),
    h('div', { class: 'bar' }, send));
  }
  const message = (ic: string, ok: boolean, title: ReportKey, body: ReportKey, ...buttons: HTMLElement[]) => centerScreen('page', top(), [
    h('div', { class: `msg-icon${ok ? ' ok' : ''}` }, icon(ic)), h('h1', { class: 'msg-title' }, t(title)), h('p', { class: 'msg-body' }, t(body)),
    // a dead sticker says nothing about the equipment it once stood on
    view === 'off' ? null : h('p', { class: 'where' }, icon('pin'), h('span', null, `${t(what)}, ${t(what === 'gate' ? 'gateAt' : 'elevatorAt')}`)),
    buttons.length ? h('div', { class: 'stackbtn' }, ...buttons) : null]);
  const btn = (k: ReportKey, primary: boolean, run: () => void) => h('button', { class: `btn block${primary ? ' primary' : ''}`, attrs: { type: 'button' }, on: { click: run } }, t(k));

  o.root.classList.add('report');
  function draw(): void {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
    document.title = view === 'off' ? t('org') : t(what);
    const screen = view === 'known' ? message('clock', false, 'knownTitle', 'knownBody', btn('me', true, () => go('sent')), btn('different', false, () => { fault = ''; go('form'); }))
      : view === 'sent' ? message('done', true, 'sentTitle', 'sentBody', btn('sentAgain', false, () => { fault = ''; photo = false; note = ''; go('form'); }))
        : view === 'many' ? message('clock', false, 'manyTitle', 'manyBody', call())
          : view === 'off' ? message('info', false, 'offTitle', 'offBody', call()) : form();
    o.root.replaceChildren(screen);
  }
  draw();
}
