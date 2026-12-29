import { setTopLayer } from '../components/top-layer';
import { tr } from '../i18n/msg/misc';

/**
 * SIGN-OUT-WAIT-2850: the page between the press on a sign-out and the sign-in page. One cover over everything (the top layer: the user menu,
 * a dialog and a toast are under it) that says "signing out…"; what is under it is inert, so nothing there is pressed twice or read out -
 * the lines about a lost connection included, which are true but caused by the sign-out itself (the server closes this browser's connections
 * before it answers). In the entry chunk with arx/auth.ts: signing out never waits for a file. `<sw-state-panel>` is the shell's own.
 */
let cover: HTMLElement | null = null;
let covered: HTMLElement[] = [];
let focused: HTMLElement | null = null;

/** A sign-out was pressed and has not ended (the page is about to be replaced by the sign-in page). */
export const signingOut = (): boolean => cover !== null;

function deepFocus(): HTMLElement | null {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el instanceof HTMLElement ? el : null;
}

export function showSigningOut(): void {
  if (cover) return;
  focused = deepFocus();
  covered = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.inert);
  for (const el of covered) el.inert = true;
  cover = document.createElement('div');
  cover.setAttribute('data-signing-out', '');
  cover.setAttribute('popover', 'manual');
  // through the CSSOM (the strict style policy of the remote channel refuses a style attribute), over the browser's own popover box
  Object.assign(cover.style, {
    position: 'fixed', inset: '0', inlineSize: '100%', blockSize: '100%', maxInlineSize: 'none', maxBlockSize: 'none', boxSizing: 'border-box', margin: '0', border: '0',
    padding: 'var(--sw-s-4)', display: 'grid', placeItems: 'center', zIndex: 'var(--sw-z-modal)', fontFamily: 'var(--sw-font)', color: 'var(--sw-text)', background: 'var(--sw-bg)',
  });
  const panel = document.createElement('sw-state-panel');
  panel.state = 'loading';
  panel.heading = tr('מתנתק…');
  cover.append(panel);
  document.body.append(cover);
  setTopLayer(cover, true);
}

/** The sign-out did not happen (the server refused it): the page comes back as it was, with the focus where it was. */
export function hideSigningOut(): void {
  if (!cover) return;
  cover.remove();
  cover = null;
  for (const el of covered) el.inert = false;
  covered = [];
  const back = focused;
  focused = null;
  requestAnimationFrame(() => back?.isConnected && back.focus({ preventScroll: true })); // after the pressed button is enabled again
}
