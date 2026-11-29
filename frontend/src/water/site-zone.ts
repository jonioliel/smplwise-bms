/**
 * FIX-UTIL3-2571 (review CU3-35 / CU4-17): the installation's time zone for the water forms' "today" - the product setting `time.zone`
 * (an IANA name), read once per visit through the shared settings cache. Until it arrives, or when it is missing / not a zone the browser
 * knows, the product's default zone is used.
 */
import { productSettings } from '../api/prefs';

const FALLBACK = 'Asia/Jerusalem';
let zone = FALLBACK;

/** The zone in force for the water forms (the installation's once `loadSiteZone` read it). */
export const siteZone = (): string => zone;

/** True for a zone name the browser's clock can use. */
export function validIana(z: unknown): z is string {
  if (typeof z !== 'string' || !z || z.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: z });
    return true;
  } catch {
    return false;
  }
}

/** Read the installation's zone (`time.zone`); a failed read keeps the last known one. */
export async function loadSiteZone(): Promise<string> {
  try {
    const z = (await productSettings())['time.zone'];
    if (validIana(z)) zone = z;
  } catch {
    /* the last known zone stays */
  }
  return zone;
}
