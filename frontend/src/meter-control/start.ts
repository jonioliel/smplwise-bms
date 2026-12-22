/**
 * METER-CONTROL-2780: started by the electricity screen for a person who may see meters: reads what the meters say now and hands it to the pages of
 * the area (live.ts). On a server that does not answer for it, nothing is handed over and the pages stay as they were.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { setMeterLive } from './live';
import { ControlData, controlStore } from './store';
import { touches } from './touches';

export class ControlTouches implements ReactiveController {
  private stop?: () => void;
  /** A meter was renamed, paused, read or removed, in its drawer or on its page: what the other pages say about it follows. */
  private readonly onChanged = (e: Event): void => {
    if ((e.composedPath()[0] as Element).localName?.startsWith('elec-meter-')) void controlStore.again();
  };
  constructor(host: ReactiveControllerHost) {
    host.addController(this);
    new ControlData(host, false);
  }
  hostConnected(): void {
    const tell = () => setMeterLive(controlStore.data && controlStore.phase !== 'off' ? touches(controlStore.data) : null, controlStore.phase !== 'loading');
    tell();
    this.stop = controlStore.watch(tell);
    window.addEventListener('changed', this.onChanged);
  }
  hostDisconnected(): void {
    this.stop?.();
    window.removeEventListener('changed', this.onChanged);
  }
}
