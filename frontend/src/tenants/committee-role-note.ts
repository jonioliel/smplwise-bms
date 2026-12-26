import { html, type TemplateResult } from 'lit';
import { canAnywhere, isApi } from '../api/session';
import { tenantsKindOf } from '../i18n/tenants';
import { tr, wordsKind } from './committee-words';

/** The roles of a card that name the committee. */
const COMMITTEE_ROLES: readonly string[] = ['committee', 'committee_chair', 'committee_treasurer'];
export const isCommitteeRole = (role: string | null | undefined): boolean => COMMITTEE_ROLES.includes(role ?? '');

/** The dialog around the link closes as with its own ✕, before the page changes. */
const closeDialog = (e: Event): void => {
  (e.currentTarget as Element).closest('sw-dialog')?.dispatchEvent(new CustomEvent('close'));
};

/**
 * COMMITTEE-ROLE-NOTE-2820: one line in the two dialogs that end a committee member ("end the membership" and "remove resident card"):
 * a role of a user is removed on the screen of users and permissions. Whoever may assign roles gets the way there, anyone else is told
 * whom to ask. `kind`: the site kind of the building on screen, as the server sent it.
 */
export function committeeRoleNote(kind: unknown): TemplateResult {
  wordsKind(tenantsKindOf(kind));
  return html`<p class="msg" data-role-note style="margin: 0">${tr('אם יש לו גם שם משתמש במערכת, תפקיד הוועד נשאר שם עד שמסירים אותו במסך "משתמשים והרשאות".')}
    ${!isApi() || canAnywhere('rbac.assign')
      ? html`<a href="#/system/access" data-role-note-link style="color: var(--sw-accent); white-space: nowrap" @click=${closeDialog}>${tr('למשתמשים והרשאות')}</a>`
      : html`<span data-role-note-ask>${tr('יש לבקש ממנהל המערכת.')}</span>`}</p>`;
}
