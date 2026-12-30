import { css, html, nothing, type ReactiveController, type ReactiveControllerHost } from 'lit';
import '../components/sw-icon';
import { ApiError } from '../api/client';
import { getWallAlarm, type WallAlarmShown } from '../api/wall';
import { wax } from '../i18n/wall-alarm';

/** With the setting off, or without the permission, a display asks again once a minute. */
const IDLE_MS = 60_000;
const RETRY_MS = 5_000;
/** An answer older than this is not the state any more: the display says that there is no connection. */
export const STALE_MS = 15_000;

/** What a display may draw now: nothing without an answer, and never an old state as if it were current. */
export function alarmNow(last: WallAlarmShown | null, at: number, now: number): WallAlarmShown | null {
  return last && now - at > STALE_MS ? { ...last, state: 'offline' } : last;
}

/** WALL-ALARM-STATE-2870: the alarm of this display, asked from the server while the screen is open. The server decides whether there is one. */
export class WallAlarm implements ReactiveController {
  private last: WallAlarmShown | null = null;
  private at = 0;
  private timer = 0;
  private turn = 0;

  constructor(private readonly host: ReactiveControllerHost, private readonly isDisplay: () => boolean = () => true) {
    host.addController(this);
  }

  hostConnected(): void {
    void this.refresh();
  }

  hostDisconnected(): void {
    this.turn += 1;
    window.clearTimeout(this.timer);
  }

  get now(): WallAlarmShown | null {
    return alarmNow(this.last, this.at, Date.now());
  }

  get ringing(): boolean {
    return this.now?.state === 'alarm';
  }

  async refresh(): Promise<void> {
    const turn = ++this.turn;
    window.clearTimeout(this.timer);
    let next = IDLE_MS;
    if (this.isDisplay()) {
      try {
        const r = await getWallAlarm();
        if (turn !== this.turn) return;
        this.last = r.alarm;
        this.at = Date.now();
        if (r.poll_s > 0) next = r.poll_s * 1000;
      } catch (e) {
        if (turn !== this.turn) return;
        if (e instanceof ApiError && (e.status === 401 || e.status === 403 || e.status === 404)) this.last = null;
        else next = RETRY_MS;
      }
    } else this.last = null;
    this.host.requestUpdate();
    this.timer = window.setTimeout(() => void this.refresh(), next);
  }
}

const ICON: Record<WallAlarmShown['state'], string> = { armed: 'lock', partial: 'shield', disarmed: 'unlock', alarm: 'warning', offline: 'offline' };

export const alarmChip = (a: WallAlarmShown | null) =>
  a?.show !== 'chip'
    ? nothing
    : html`<span class="al" data-wall-alarm="chip" data-al=${a.state} role="status"><sw-icon name=${ICON[a.state]}></sw-icon><span class="nm" dir="auto">${a.name || wax('noName')}</span><b>${wax(a.state)}</b></span>`;

export const alarmBar = (a: WallAlarmShown | null) =>
  a?.show !== 'bar'
    ? nothing
    : html`<div class="albar" data-wall-alarm="bar" data-al=${a.state} role="status"><sw-icon name=${ICON[a.state]}></sw-icon><span class="alw"><b>${wax(a.state)}</b><span class="nm"><bdi>${a.name || wax('noName')}</bdi>${a.state === 'offline' ? html`<span class="unsure"> · ${wax('offlineMore')}</span>` : nothing}</span></span></div>`;

/** The five looks. Read from across a room, so each state has a colour, an icon and a word of its own. No connection has no fill: a broken
 * outline and stripes, so nobody takes it for a disarmed alarm. `--u` is one pixel at the scale of the wall display (`--s`); the camera screen has none. */
export const alarmStyles = css`
  .al,
  .albar {
    --u: calc(0.0625rem * var(--s, 1));
    box-sizing: border-box;
    border: calc(2 * var(--u)) solid color-mix(in srgb, var(--t) 70%, transparent);
    background: color-mix(in srgb, var(--t) 30%, var(--sw-video-bg));
    color: var(--sw-on-video);
  }
  [data-al='armed'] {
    --t: var(--sw-alarm-armed);
  }
  [data-al='partial'] {
    --t: var(--sw-alarm-partial);
  }
  [data-al='disarmed'] {
    --t: var(--sw-alarm-disarmed);
  }
  [data-al='alarm'] {
    --t: var(--sw-alarm-ringing-line);
    background: var(--sw-alarm-ringing);
    border-color: var(--t);
  }
  [data-al='offline'] {
    --t: var(--sw-alarm-offline);
    border-style: dashed;
    border-color: var(--t);
    background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--t) 20%, transparent) 0 calc(8 * var(--u)), transparent calc(8 * var(--u)) calc(18 * var(--u))), var(--sw-video-bg);
  }
  .al {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: calc(8 * var(--u));
    block-size: calc(44 * var(--u));
    max-inline-size: 100%;
    padding: 0 calc(16 * var(--u));
    border-radius: var(--sw-r-pill);
    font-size: calc(17 * var(--u));
    white-space: nowrap;
  }
  .al sw-icon,
  .albar sw-icon {
    flex: none;
    inline-size: calc(20 * var(--u));
    block-size: calc(20 * var(--u));
    color: color-mix(in srgb, var(--t) 60%, white);
  }
  .albar sw-icon {
    inline-size: calc(38 * var(--u));
    block-size: calc(38 * var(--u));
  }
  [data-al='alarm'] sw-icon {
    color: var(--sw-on-video);
  }
  .al b {
    flex: none;
    font-size: calc(19 * var(--u));
    font-weight: var(--sw-fw-bold);
  }
  /* a long name is cut, the word never is */
  .al .nm {
    min-inline-size: 0;
    max-inline-size: 16ch;
    overflow: hidden;
    text-overflow: ellipsis;
    opacity: 0.85;
  }
  .albar {
    display: flex;
    align-items: center;
    gap: calc(16 * var(--u));
    min-inline-size: 0;
    padding: calc(8 * var(--u)) calc(20 * var(--u));
    border-radius: var(--sw-r-lg);
  }
  .alw {
    display: grid;
    min-inline-size: 0;
  }
  .alw b {
    font-size: calc(32 * var(--u));
    font-weight: var(--sw-fw-bold);
    line-height: 1.1;
    white-space: nowrap;
  }
  .alw .nm {
    display: flex;
    min-inline-size: 0;
    font-size: calc(15 * var(--u));
    white-space: pre;
    opacity: 0.9;
  }
  .alw bdi {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .alw .unsure {
    flex: none;
  }
`;
