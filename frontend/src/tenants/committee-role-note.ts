import { html, nothing, type TemplateResult } from 'lit';
import { can, canAnywhere, isApi } from '../api/session';
import { tenantsKindOf } from '../i18n/tenants';
import { tr, wordsKind } from './committee-words';

/** The dialog around the link closes as with its own ✕, before the page changes. */
const closeDialog = (e: Event): void => {
  (e.currentTarget as Element).closest('sw-dialog')?.dispatchEvent(new CustomEvent('close'));
};

/**
 * COMMITTEE-ROLE-NOTE-2820: one line in the two dialogs that end a committee member ("end the membership" and "remove resident card"):
 * a role of a user is removed on the screen of users and permissions. Whoever may assign roles gets the way there. Anyone but a full
 * administrator (the server's `full_authority`: both permissions on the whole installation) is told whom to ask: which roles the others
 * may take away is a setting. `kind`: the site kind of the building on screen, as the server sent it.
 */
export function committeeRoleNote(kind: unknown): TemplateResult {
  wordsKind(tenantsKindOf(kind));
  const full = !isApi() || (can('rbac.assign') && can('rbac.roles.manage'));
  const assigns = full || canAnywhere('rbac.assign');
  return html`<p class="msg" data-role-note style="margin: 0; white-space: normal">${tr('אם יש לו גם שם משתמש במערכת, תפקיד הוועד נשאר שם עד שמסירים אותו במסך "משתמשים והרשאות".')}
    ${assigns
      ? html`<a href="#/system/access" data-role-note-link style="color: var(--sw-accent); white-space: nowrap" @click=${closeDialog}>${tr('למשתמשים והרשאות')}</a>`
      : nothing}
    ${full ? nothing : html`<span data-role-note-ask>${assigns ? tr('אם אי אפשר להסיר שם, יש לבקש ממנהל המערכת.') : tr('יש לבקש ממנהל המערכת.')}</span>`}</p>`;
}
