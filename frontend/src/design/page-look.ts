/** The <html> attributes PageLookController mirrors, and the host attribute each becomes. */
const PAGE_LOOK: Record<string, string> = { 'data-theme': 'data-page-theme', 'data-skin': 'data-page-skin' };
const pageLookHosts = new Set<HTMLElement>();
let pageLookObserver: MutationObserver | null = null;

function mirrorPageLook(host: HTMLElement) {
  const root = document.documentElement;
  for (const [from, to] of Object.entries(PAGE_LOOK)) {
    const v = root.getAttribute(from);
    if (v === null) host.removeAttribute(to);
    else if (host.getAttribute(to) !== v) host.setAttribute(to, v);
  }
}

/**
 * SW-TOGGLE-LTR-2640: the page's scheme and skin - the `data-theme` / `data-skin` attributes on <html> - mirrored onto the host as
 * `data-page-theme` / `data-page-skin`, so a component keys its styles on `:host([data-page-theme='dark'])` instead of
 * `:host-context(html[data-theme='dark'])`. :host-context() is Chromium only: Safari and Firefox drop the whole rule (the calendars
 * kept their light hues in the dark scheme there). The controller reads the attributes themselves - one shared MutationObserver on
 * <html> - so it follows design/apply.ts and anything else that writes them, exactly as the selector did; SkinController follows
 * the design state instead (design/skin.ts). No imports: tests/unit-page-look-2640.spec.ts runs it on fakes in node. No re-render:
 * only CSS keys on the mirror.
 */
export class PageLookController {
  constructor(private host: HTMLElement & { addController(c: unknown): void }) {
    host.addController(this);
  }
  hostConnected() {
    mirrorPageLook(this.host);
    pageLookHosts.add(this.host);
    if (!pageLookObserver && typeof MutationObserver !== 'undefined') {
      pageLookObserver = new MutationObserver(() => pageLookHosts.forEach(mirrorPageLook));
      pageLookObserver.observe(document.documentElement, { attributes: true, attributeFilter: Object.keys(PAGE_LOOK) });
    }
  }
  hostDisconnected() {
    pageLookHosts.delete(this.host);
    if (!pageLookHosts.size) {
      pageLookObserver?.disconnect();
      pageLookObserver = null;
    }
  }
}
