/**
 * METER-CONTROL-2780: the hour of the readings. "12 seconds ago" is counted by the server's clock (`now` of GET /energy/control), so a screen
 * whose own clock is wrong still says the truth; the demo and the tests stand still at one moment.
 */
let offset = 0;
let still: number | null = null;

export const now = (): number => still ?? Date.now() + offset;
export const setNow = (iso: string): void => void (offset = Date.parse(iso) - Date.now());
export const standStill = (t: number): void => void (still = t);
