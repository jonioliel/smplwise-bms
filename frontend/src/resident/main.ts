/**
 * TENANTS-PAGE-2690: the entry of the residents' page (frontend/resident.html, built by vite.resident.config.ts into its own folder and
 * served only by the residents' gate). It imports nothing outside src/resident (tests/unit-resident-2690.spec.ts). No service worker and no
 * push in this phase: offline means what the page saved in this browser.
 */
import './tokens.css';
import './styles.css';
import './section-messages.css'; // row MSG: the messages feed's stylesheet (a section module imports no .css)
import './sections';
import { ResidentApp } from './app';
import { GateClient } from './api';
import { placeOf } from './base';
import { appBridge } from './bridge';
import { SavedState } from './store';

const root = document.getElementById('arx-resident-root');
const place = placeOf(window.location.pathname, window.location.hash);
let storage: Storage | null = null;
try {
  storage = window.localStorage;
} catch {
  storage = null; // a browser that refuses storage: the page works, without the saved copy
}

if (root && place) {
  const store = new SavedState(storage);
  const bridge = appBridge(window);
  let link = place.link ?? store.read().link;
  const api = new GateClient({ prefix: place.prefix, fetch: window.fetch.bind(window), link: () => link, bridge });
  const app = new ResidentApp({
    root, place, api, store, bridge, nav: navigator.languages ?? [navigator.language],
    replaceUrl: (url) => window.history.replaceState(null, '', url),
  });
  window.addEventListener('hashchange', () => {
    const next = placeOf(window.location.pathname, window.location.hash)?.link;
    if (next && next !== link) {
      link = next;
      window.location.reload();
    }
  });
  window.addEventListener('online', () => {
    void app.back(); // a sign-out made offline reaches the gate; a screen waiting for the connection tries again
  });
  void app.start();
} else if (root) {
  root.textContent = 'Arx';
}
