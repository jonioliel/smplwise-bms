/**
 * HEALTH-WARN-2620 - the user's "הסתר" of the top health banner, kept on the server in /me/prefs `health.banner_hidden` = {sig, at}
 * so it follows the user to another device; without a backend (the static demo) or when the write fails it holds for the page only.
 * The rules (what the banner shows, when a hidden one comes back) are in shell/health-banner-logic.ts.
 */
import { getMyPrefs, putMyPrefs } from '../api/me-prefs';
import { isApi } from '../api/session';
import { parseHidden, type BannerHidden } from './health-banner-logic';

// one store per signed-in user, like the setup hint's dismissal
let current: BannerHidden | null = null;
let loaded = false;
let loading: Promise<void> | null = null;
let owner: string | null = null;
let touched = false; // "הסתר" was pressed on this page: a read still in flight must not undo it

/** A new signed-in user starts clean and reads their own stored choice. Returns whether the store was reset. */
export function resetBannerFor(userId: string | null): boolean {
  if (userId === owner) return false;
  owner = userId;
  current = null;
  touched = false;
  loaded = false;
  loading = null;
  return true;
}

export const bannerHidden = (): BannerHidden | null => current;
export const bannerHiddenLoaded = (): boolean => loaded;

/** Reads the stored choice once, only when a banner is about to show (a failed read shows the banner: it is only a preference). */
export function loadBannerHidden(): Promise<void> {
  if (loaded) return Promise.resolve();
  const mine = owner;
  loading ??= (async () => {
    if (isApi()) {
      try {
        const got = parseHidden((await getMyPrefs()).prefs['health.banner_hidden']);
        if (owner !== mine) return; // another user signed in meanwhile: their own read follows
        if (!touched) current = got;
      } catch {
        /* keep what this page knows */
      }
    }
    if (owner === mine) loaded = true;
  })();
  return loading;
}

/** "הסתר": hidden now for this user; stored on the server (a refused write keeps it for the page). */
export async function hideBanner(sig: string, now = Date.now()): Promise<void> {
  current = { sig, at: new Date(now).toISOString() };
  touched = true;
  loaded = true;
  loading = Promise.resolve();
  if (!isApi()) return;
  try {
    await putMyPrefs({ 'health.banner_hidden': current });
  } catch {
    /* offline or refused: hidden for this page only */
  }
}
