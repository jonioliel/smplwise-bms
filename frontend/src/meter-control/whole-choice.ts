/** METERS-DIAGRAM-ALL-2830: how this device shows the electrical diagram - the whole tree (until somebody chooses), or one board. The address says it first. */
const KEY = 'sw.elec.diagram';
export type Form = 'whole' | 'one';

export function formOf(params: URLSearchParams): Form {
  const asked = params.get('tree');
  if (asked === 'one' || (asked !== 'whole' && params.get('board'))) return 'one';
  if (asked === 'whole') return 'whole';
  try {
    return localStorage.getItem(KEY) === 'one' ? 'one' : 'whole';
  } catch {
    return 'whole';
  }
}
export function keepForm(form: Form): void {
  try {
    localStorage.setItem(KEY, form);
  } catch {
    /* a browser that keeps nothing: the address still says it */
  }
}
