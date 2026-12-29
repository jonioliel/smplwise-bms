import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { onSession, session } from '../api/session';

/**
 * What one person folded in a places tree, or opened where a row starts folded: kept in this browser, for each person alone (FLOOR-SUBAREAS-2850).
 * Until it is known who looks nothing is read and nothing is written. What was kept before the person was in the key is read until that person
 * changes something, and is never written again.
 */
export class FoldedPlaces implements ReactiveController {
  ids: ReadonlySet<string> = new Set();
  private own: string | null = null;
  private stop?: () => void;

  constructor(private readonly host: ReactiveControllerHost, private readonly key: string) {
    host.addController(this);
    this.follow();
  }

  hostConnected() {
    this.stop = onSession(() => this.follow());
  }
  hostDisconnected() {
    this.stop?.();
  }

  toggle(id: string) {
    const next = new Set(this.ids);
    if (!next.delete(id)) next.add(id);
    this.ids = next;
    this.host.requestUpdate();
    if (!this.own) return;
    try {
      localStorage.setItem(this.own, JSON.stringify([...next]));
    } catch {
      /* storage unavailable: the choice lasts until the page closes */
    }
  }

  private follow() {
    // the demo has nobody to tell apart
    const own = session.mode === 'demo' ? this.key : session.mode === 'api' && session.me ? `${this.key}.${session.me.user.id}` : null;
    if (!own || own === this.own) return;
    this.own = own;
    this.ids = new Set(this.read(own) ?? this.read(this.key) ?? []);
    this.host.requestUpdate();
  }

  /** The live wall kept a list with commas, the others JSON. */
  private read(key: string): string[] | null {
    try {
      const v = localStorage.getItem(key);
      if (v === null) return null;
      const ids: unknown = v.startsWith('[') ? JSON.parse(v) : v.split(',');
      return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string' && x !== '') : [];
    } catch {
      return [];
    }
  }
}
