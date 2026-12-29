import { noChange } from 'lit';
import { Directive, PartType, directive, type PartInfo, type PropertyPart } from 'lit/directive.js';
import { setCommittedValue } from 'lit/directive-helpers.js';

class SavedValue extends Directive {
  private of: string | null = null;

  constructor(part: PartInfo) {
    super(part);
    if (part.type !== PartType.PROPERTY) throw new Error('savedValue() works on a property only');
  }

  render(_busy: boolean, saved: unknown, _of = ''): unknown {
    return saved;
  }

  override update(part: PropertyPart, [busy, saved, of = '']: [boolean, unknown, string?]): unknown {
    if (busy && this.of === of) return noChange;
    this.of = of;
    if ((part.element as unknown as Record<string, unknown>)[part.name] === saved) return noChange;
    setCommittedValue(part); // the page itself is what counts, not what was written last (as `live` of lit)
    return saved;
  }
}

/**
 * SELECT-REFUSED-2850: the value of a list that saves the moment something is chosen: `.selected=${savedValue(this.busy, <is saved>, <whose>)}`.
 * While the save is on its way (`busy`: the list is disabled) what was chosen stays in the list. When it ends the list shows the value that is
 * saved, also after a refusal. `of` names the row or the person: a list that is drawn for another one shows the value of that one at once.
 */
export const savedValue = directive(SavedValue);
