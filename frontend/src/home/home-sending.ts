// HOME-SENDING-2870 (owner answer 17a of 30.12.2026): from the press until the answer, the button of a door or a scene shows a turning ring and "שולח…".
// What is known about the door ("נעולה") stays in its own line: a command on its way is not a state.
import { html } from 'lit';
import { tr } from '../i18n/msg/home';

/** The ring that turns while a command is on its way; the words beside it are what a screen reader hears. */
export const turning = html`<i class="turning" aria-hidden="true"></i>`;

export const sendingWord = () => html`${turning}<span class="going">${tr('שולח…')}</span>`;
