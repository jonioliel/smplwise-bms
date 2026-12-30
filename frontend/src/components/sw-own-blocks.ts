import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-button';
import { revokeBinding } from '../api/access';
import { describeError } from '../api/client';
import { loadSession, onSession } from '../api/session';
import type { Me } from '../api/types';
import { tr } from '../i18n/msg/mfa';

type Block = NonNullable<Me['own_blocks']>[number];

/**
 * ARX-SYSTEM-ADMIN-2860: החשבון שלי › אבטחה - the blocks on an administrator of the home system who works from inside. The server sends them
 * (`/me` own_blocks) only to him, whatever the blocks take away, and lets him end them; so he is never locked out of his own system. Nothing
 * to show: nothing is drawn.
 */
@customElement('sw-own-blocks')
export class SwOwnBlocks extends LitElement {
  @state() private blocks: Block[] = [];
  @state() private busy = '';
  @state() private error = '';
  private off?: () => void;

  connectedCallback() {
    super.connectedCallback();
    this.off = onSession((s) => (this.blocks = s.me?.own_blocks ?? []));
  }

  disconnectedCallback() {
    this.off?.();
    super.disconnectedCallback();
  }

  private async end(b: Block) {
    this.busy = b.id;
    this.error = '';
    try {
      await revokeBinding(b.id);
      await loadSession();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = '';
    }
  }

  /** An element without a box: an empty one would still take the space between the blocks of the page. */
  protected willUpdate() {
    this.hidden = !this.blocks.length && !this.error;
  }

  render() {
    if (this.hidden) return nothing;
    return html`<section aria-labelledby="h-blocks">
      <h3 id="h-blocks">${tr('חסימות על המשתמש שלך')}</h3>
      <p>${tr('חסימה מונעת פעולות גם ממנהל מערכת. אפשר לבטל אותה כאן, כל עוד עובדים מתוך הרשת של הבניין.')}</p>
      <ul>
        ${this.blocks.map((b) => html`<li data-own-block=${b.id}>
          <span class="t"><strong>${b.role_name}</strong> · ${b.scope_name}${b.group ? html`<small>${tr('דרך הקבוצה "{name}". הביטול חל על כל חברי הקבוצה.', { name: b.group })}</small>` : nothing}</span>
          <sw-button size="sm" ?disabled=${!!this.busy} @click=${() => void this.end(b)}>${this.busy === b.id ? tr('מבטל…') : tr('ביטול החסימה')}</sw-button>
        </li>`)}
      </ul>
      ${this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing}
    </section>`;
  }

  static styles = css`
    section {
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    h3,
    p {
      margin: 0 0 var(--sw-s-2);
      font-size: inherit;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-block-size: var(--sw-s-8);
      border-block-start: thin solid var(--sw-border);
    }
    .t {
      flex: 1;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    small {
      display: block;
      color: var(--sw-text-3);
    }
    .err {
      color: var(--sw-danger-text);
    }
  `;
}
