/**
 * PAGE-ACCESS-2770: may the signed-in person open this address - its page is open to him and he holds its permission? For a button that
 * moves by script (a link is hidden by shell/closed-links.ts) and for a link that has nothing to say without its page. An address with
 * several pages counts while one of them answers. The static demo has no permissions: always.
 */
import { canAnywhere, canNav, isApi } from '../api/session';
import { tabPermitted } from './nav';
import { addressOpen, pageOpen, pagesAt } from './page-gate';

export function canOpen(address: string): boolean {
  if (!isApi()) return true;
  if (!addressOpen(address)) return false;
  const owners = pagesAt(address);
  return !owners?.length || owners.some((o) => pageOpen(o) && (o.endsWith('/*') || tabPermitted(o, canNav)));
}

/** The recordings: the pages a "play it" button leads to. */
export const PLAYBACK = '#/investigate/playback';
export const HISTORY_MAP = '#/investigate/floors/f0/history';
export const EXPORTS = '#/investigate/exports';
/** "Add to a case" from another screen belongs to the cases page. */
export const mayUseCases = (): boolean => canOpen('#/investigate/cases');
/** A clip played inside its own page (an event): "without recordings" closes it with the recording pages, and the permission leaves with them. */
export const mayPlay = (): boolean => !isApi() || canAnywhere('video.playback');
