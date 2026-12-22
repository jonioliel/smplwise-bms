/**
 * PAGE-ACCESS-2770: one style rule for every shadow root of the app - a link to a page that is closed to the signed-in person is not drawn,
 * whichever screen wrote it (shell/page-gate.ts closedLinkCss). The rule is rewritten in place when the person's pages change, so a screen
 * that is already open follows at once. Buttons that move by script ask `canOpen` (shell/can-open.ts). Imported by main.ts after the
 * skin's sheet and before any component. Hiding is a courtesy: the server refuses the page's routes on its own.
 */
import { ReactiveElement } from 'lit';
import { closedLinkCss, onPageLimits } from './page-gate';

try {
  const sheet = new CSSStyleSheet();
  const sync = () => sheet.replaceSync(closedLinkCss());
  sync();
  onPageLimits(sync);
  const proto = ReactiveElement.prototype as unknown as { createRenderRoot(): ShadowRoot | HTMLElement };
  const original = proto.createRenderRoot;
  proto.createRenderRoot = function patched(this: unknown) {
    const root = original.call(this);
    if ('adoptedStyleSheets' in root) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return root;
  };
} catch {
  /* no constructable stylesheets: the link stays, its address answers "this page is not open to you" */
}
