import { noChange } from 'lit';
import { Directive, PartType, directive, type ElementPart, type PartInfo } from 'lit/directive.js';

/**
 * FORM-ERROR-SEEN-2820: a message that comes at the end of a form that scrolls. It is added under whatever is on the screen, so the answer of the
 * server could stay below the edge while the buttons, which do not scroll, looked as if nothing had happened. `seen(text)` on the message brings
 * it into view when it comes and when its text changes; a message that is in view already does not move anything.
 *   html`<div class="alert err" role="alert" ${seen(this.error)}>${this.error}</div>`
 */
class Seen extends Directive {
  private said = '';

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.ELEMENT) throw new Error('seen() stands on an element');
  }

  render(_text: string): unknown {
    return noChange;
  }

  override update(part: ElementPart, [text]: [string]): unknown {
    if (text && text !== this.said) requestAnimationFrame(() => show(part.element as HTMLElement));
    this.said = text;
    return noChange;
  }
}

function show(el: HTMLElement): void {
  // the dialogs of a page share one message: the copies in the closed ones stay where they are
  if (!el.getClientRects().length || getComputedStyle(el).visibility !== 'visible') return;
  el.style.scrollMarginBlock = 'var(--sw-s-4)'; // clear of the soft edge of a sheet
  el.scrollIntoView({ block: 'nearest' });
}

export const seen = directive(Seen);
