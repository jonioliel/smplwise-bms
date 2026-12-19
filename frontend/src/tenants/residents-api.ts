/**
 * TENANTS-RESIDENTS-2690: the calls of the residents screen (design docs/changes/CR-TENANTS-2690.md section 8.1).
 *
 *  - the core's card routes (routers/tenants.py, TENANTS-CORE-2690): one card, create / edit / move / remove, the logged reveal of one
 *    number (the summary, the building picture and a unit's cards are the core's own calls, api/tenants.ts);
 *  - this row's two reads (routers/tenants_residents.py): the residents picture of a building and the paged, filtered card list (a POST
 *    with the filters in its body: the search text - a name or a phone number - is never part of an address, which logs keep);
 *  - the PAIRED PHONES of a card - the plug point for TENANTS-GATE-2690. The gate row owns GET /tenants/cards/{id}/devices and
 *    DELETE /tenants/devices/{id} (revoke). The screen asks for the list only when the card's `app.devices` (the core's device-counter
 *    registry, 0 for every card until the gate registers its counter) is above 0, so before the gate merges nothing is fetched and the
 *    panel shows the app-link state. `setDeviceSource()` swaps the source (the gate row's own client, or a fake in a demo); the default
 *    is the HTTP source below, written to the change request's outline (`{devices: TenantDevice[]}`).
 */
import { del, get, patch, path, post, query } from '../api/client';
import type { TenantCardAnswer, TenantPhoneReveal } from '../api/generated/wire-tenants';
import type { TenantsResidentsOverview, TenantsResidentsPage } from '../api/generated/wire-tenants-residents';
import type { TenantCardDevices, TenantJoinCode } from '../api/generated/wire-tenants-gate';
import type { TenantNumberWatchAnswer } from '../api/generated/wire-tenants-privacy';
import { NO_PAIRING, type CardSearchBody, type DeviceView, type TenantDevice } from './residents-logic';

export const residentsOf = (buildingId: string) => get<TenantsResidentsOverview>(path`tenants/buildings/${buildingId}/residents`);

export const cardsPage = (buildingId: string, body: CardSearchBody) =>
  post<TenantsResidentsPage>(path`tenants/buildings/${buildingId}/cards/search`, body);

export const cardOf = (cardId: string) => get<TenantCardAnswer>(path`tenants/cards/${cardId}`);
export const createCard = (body: Record<string, unknown>) => post<TenantCardAnswer>('tenants/cards', body);
export const patchCard = (cardId: string, body: Record<string, unknown>) => patch<TenantCardAnswer>(path`tenants/cards/${cardId}`, body);
export const moveCard = (cardId: string, revision: number, unitId: string) => post<TenantCardAnswer>(path`tenants/cards/${cardId}/move`, { revision, unit_id: unitId });
export const removeCard = (cardId: string, revision: number) => del(path`tenants/cards/${cardId}` + query({ revision }));
/** TENANTS-MULTI-UNIT: an extra unit of the same building on a card (the management only), and its removal. */
export const addCardUnit = (cardId: string, revision: number, unitId: string) => post<TenantCardAnswer>(path`tenants/cards/${cardId}/units`, { revision, unit_id: unitId });
export const removeCardUnit = (cardId: string, revision: number, unitId: string) => del(path`tenants/cards/${cardId}/units/${unitId}` + query({ revision }));
/** The number of one card. The server writes its activity and audit rows before it answers. */
export const revealPhone = (cardId: string) => post<TenantPhoneReveal>(path`tenants/cards/${cardId}/phone/reveal`);
/** TENANTS-ANSWERS-A-2690 (owner Q58): a one-time join code for a number that refused WhatsApp - the system administrator only; shown
 * once (the server keeps only its hash), never sent anywhere. */
export const makeJoinCode = (cardId: string) => post<TenantJoinCode>(path`tenants/cards/${cardId}/join-code`);
/** TENANTS-PRIVACY-PHONE-SWAP-2730: another manager than the one who changed the card's number confirms it is the same person. */
export const confirmSamePerson = (cardId: string, revision: number) =>
  post<TenantNumberWatchAnswer>(path`tenants/cards/${cardId}/same-person`, { revision });
/** TENANTS-GATE-PAIR-RESUME-2730: the card's "resume pairing" - the gate's existing route lifts the number's pause and caps
 * (`tenants.manage`, audited); the answer is the number's paired phones and its pairing state. */
export const resumePairing = (cardId: string) => post<TenantCardDevices>(path`tenants/cards/${cardId}/pairing/resume`);

// ------------------------------------------------------------------------------------------------ paired phones (TENANTS-GATE-2690)

export interface DeviceSource {
  /** The paired phones of a card (every state; the screen lists the live ones). */
  list(cardId: string): Promise<TenantDevice[]>;
  /** End one pairing at once (the gate checks the device's state on every request: access ends on the next one). */
  revoke(deviceId: string): Promise<void>;
  /** TENANTS-CARD-DEVICE-BUTTONS-2730: the phones and the number's pairing state in one read. */
  view(cardId: string): Promise<DeviceView>;
  /** The management approves a phone that waits (POST .../devices/approve; `tenants.manage`, audited `device.approved`). */
  approve(cardId: string, deviceId: string): Promise<DeviceView>;
  /** The management lifts the number's pause and caps (POST .../pairing/resume; `tenants.manage`, audited `pair.resumed`). */
  resume(cardId: string): Promise<DeviceView>;
}

function viewOf(r: TenantCardDevices | null | undefined): DeviceView {
  return {
    devices: Array.isArray(r?.devices) ? r.devices.map((d): TenantDevice => ({ update_available: false, ...d })) : [],
    pairing: { ...NO_PAIRING, ...(r?.pairing ?? {}) },
  };
}

const httpDevices: DeviceSource = {
  async list(cardId) {
    // RELEASE-2690-TRAIN: the gate's answer, as generated from its model (wire-tenants-gate). CR 8.1 names `update_available`, which
    // the gate's model does not send yet: false until it does (a follow-up of row GATE) - a value it sends wins.
    return (await httpDevices.view(cardId)).devices;
  },
  async view(cardId) {
    return viewOf(await get<TenantCardDevices>(path`tenants/cards/${cardId}/devices`));
  },
  async approve(cardId, deviceId) {
    return viewOf(await post<TenantCardDevices>(path`tenants/cards/${cardId}/devices/approve`, { device_id: deviceId, approve: true }));
  },
  async resume(cardId) {
    return viewOf(await post<TenantCardDevices>(path`tenants/cards/${cardId}/pairing/resume`));
  },
  async revoke(deviceId) {
    await del(path`tenants/devices/${deviceId}`);
  },
};

let source: DeviceSource = httpDevices;

/** The gate row (or a demo) plugs its own source in; null puts the HTTP source back. */
export function setDeviceSource(s: DeviceSource | null): void {
  source = s ?? httpDevices;
}

export function deviceSource(): DeviceSource {
  return source;
}
