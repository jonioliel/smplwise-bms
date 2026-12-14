/**
 * SUPPORT-WINDOW-2670: the installer's time-limited support window (backend routers/support_window.py). The manager's calls need
 * `identity.local.manage`; the `support-window/...` calls answer only the window's own installer.
 */
import { get, path, post } from './client';
import { currentUiLang } from '../i18n/ui-lang-boot';
import type * as Wire from './generated/wire-support-window';

export type SupportWindow = Wire.SupportWindow;
export type SupportWindows = Wire.SupportWindows;
export type SupportTechnical = Wire.SupportTechnical;
export type SupportSession = Wire.SupportSession;
export type SupportDuration = SupportWindow['duration'];

export interface OpenWindow {
  name: string;
  duration: SupportDuration;
  live: boolean;
  diagnostics: boolean;
}

export const supportWindows = () => get<Wire.SupportWindows>('support-windows');
export const openSupportWindow = (body: OpenWindow) => post<Wire.SupportWindowOpened>('support-windows', body);
export const newSupportLink = (id: string) => post<Wire.SupportWindowOpened>(path`support-windows/${id}/link`);
export const endSupportWindow = (id: string) => post<Wire.SupportWindow>(path`support-windows/${id}/end`);

export const supportTechnical = () => get<Wire.SupportTechnical>(`support-window/technical?lang=${currentUiLang()}`);
export const supportCheck = () => post<Wire.SupportTechnical>(`support-window/technical/check?lang=${currentUiLang()}`);
export const supportSession = () => get<Wire.SupportSession>('support-window/session');
export const supportFinish = () => post<Wire.SupportFinished>('support-window/finish');

/** The link as it is handed to the installer: with the user name in the fragment (it never reaches a server), so the sign-in page is filled. */
export function supportLinkText(link: Wire.SupportWindowLink, username: string): string {
  return `${link.url ?? link.path}&u=${encodeURIComponent(username)}`;
}

/** Seconds left now, from the server's answer and this page's own steady clock (a wrong wall clock on this device changes nothing). */
export class Countdown {
  private at = 0;
  private left = 0;
  set(seconds: number): void {
    this.left = seconds;
    this.at = performance.now();
  }
  get seconds(): number {
    return Math.max(0, this.left - (performance.now() - this.at) / 1000);
  }
}
