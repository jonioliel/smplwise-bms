/**
 * RESIDENT-BILLS-UI-2800: the registration of the download page (row LINK, `/<prefix>/d`). The page itself (download-page.ts) is a part of
 * its own, loaded only at that address: whoever opens the residents' page never downloads it, and its place in the first load is free.
 */
import { h } from './dom';
import { registerEntryPage } from './registry';
import { text } from './text';

registerEntryPage({
  route: 'd',
  render: ({ lang }) => {
    const words = h('p', { class: 'lead' }, text(lang, 'loading'));
    const host = h('div', null, h('main', { class: 'screen center', attrs: { 'data-screen': 'loading' } }, words));
    void import('./download-page').then((m) => m.mountHere(host, lang), () => {
      words.textContent = text(lang, 'noConnection');
      // a new load, not a second import: a browser may keep a module that failed to load for the page's whole life
      words.after(h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: () => window.location.reload() } }, text(lang, 'retry')));
    });
    return host;
  },
});
