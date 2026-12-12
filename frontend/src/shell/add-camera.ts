/**
 * CAMWALL-REDESIGN-2630 step 2 (owner decision 1, 10.12): "הוסף מצלמה" - a camera without a recorder, by its RTSP address - is an item of
 * the USER MENU on every screen, and only there (never in the wall's "עוד", never in its empty state). It is offered to a system
 * administrator only: a user holding BOTH `sources.configure` (the decision) and `system.configure` - what `POST /cameras/standalone`
 * requires (review 2630 L6; the dialog's stream test `POST /cameras/source/test` needs `system.configure`); the server checks every call
 * itself.
 *
 * The shell mounts this element once. It registers the item through the screen-edit registry (shell/screen-edit.ts), so the menu shows
 * it like any other item, and opens the product's own dialog (components/camera-source-dialog.ts, `add` mode: name, area, main and sub
 * addresses, "בדוק זרם" with its preview). The dialog is its own chunk, fetched on the first press. The same dialog still lives in
 * הגדרות › אבטחה › NVR › "מצלמות ללא מקליט", where the cameras are also edited, removed and searched for on the network.
 */
import { LitElement, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { can, cap, isApi, loadSession } from '../api/session';
import { navigate } from '../router';
import { registerScreenEdit } from './screen-edit';
import { mayAddCamera } from './add-camera-logic';
import { tr } from '../i18n/msg/shell';

/** Where the network search lives (the discovery wizard of the recorder settings). */
const FIND_HREF = '#/system/security/nvr';

@customElement('sw-add-camera')
export class SwAddCamera extends LitElement {
  @state() private open = false;
  @state() private ready = false;
  private off?: () => void;

  protected createRenderRoot() {
    return this; // no styles of its own: the dialog is a top-layer element with its own shadow root
  }

  connectedCallback() {
    super.connectedCallback();
    this.off = registerScreenEdit({ id: 'add-camera', label: tr('הוסף מצלמה'), icon: 'plus', can: () => mayAddCamera(isApi(), can), run: () => void this.show() });
  }

  disconnectedCallback() {
    this.off?.();
    this.off = undefined;
    super.disconnectedCallback();
  }

  private async show() {
    if (!this.ready) {
      await import('../components/camera-source-dialog');
      this.ready = true;
    }
    this.open = true;
  }

  /** The camera is added: without an NVR the camera screens follow "is there a camera without a recorder" (/me), so the session is
   * read again; then the new camera's own screen opens - the picture is the confirmation. */
  private added(e: CustomEvent<{ camera?: { id?: string } }>) {
    this.open = false;
    if (isApi() && !cap('nvr')) void loadSession();
    const id = e.detail?.camera?.id;
    if (id) navigate(`/live/cameras/${id}`);
  }

  render() {
    if (!this.ready) return nothing;
    return html`<camera-source-dialog mode="add" find-href=${FIND_HREF} .open=${this.open} data-add-camera @close=${() => (this.open = false)} @saved=${(e: CustomEvent<{ camera?: { id?: string } }>) => this.added(e)}></camera-source-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-add-camera': SwAddCamera;
  }
}
