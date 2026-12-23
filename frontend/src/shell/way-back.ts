/**
 * METER-PLACE-EMPTY-2790: one click back to where the person was, after a button led him to the sites or to the floors of a building to add
 * what was missing there. The screen of the sites and the one of the floors show it in their head. In memory only, and only while he stays
 * among those screens: any other page forgets it.
 */
import { html, nothing, type TemplateResult } from 'lit';
import '../components/sw-button';

const AMONG = '#/explore/';
let back: { label: string; address: string } | null = null;

/** Opens `address` (one of the screens of the sites) and keeps the present one for the way back. */
export function goAndComeBack(address: string, label: string): void {
  back = { label, address: window.location.hash };
  window.location.hash = address;
}

globalThis.window?.addEventListener('hashchange', () => {
  if (!window.location.hash.startsWith(AMONG)) back = null;
});

/** The button, for the `actions` of a page; nothing for who did not come from elsewhere. */
export const wayBack = (): TemplateResult | typeof nothing => {
  const to = back;
  return to ? html`<sw-button slot="actions" icon="chevronBack" data-way-back @click=${() => (window.location.hash = to.address)}>${to.label}</sw-button>` : nothing;
};
