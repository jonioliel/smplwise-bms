import type { ShiftDeliveryChange, ShiftDeliveryConfig } from '../api/shift-handover';
import type { EditFields } from '../components/shared-edit';

/** LOST-EDITS-REST-2830: the automatic sending of the shift summary as a form that another manager may be saving too (components/shared-edit.ts). */
export type ShiftDeliveryForm = Required<ShiftDeliveryChange>;
export type ShiftDeliveryKey = keyof ShiftDeliveryForm;

export const SHIFT_DELIVERY_FIELDS: EditFields<ShiftDeliveryForm, ShiftDeliveryKey> = {
  enabled: { of: ['enabled'] }, when: { of: ['when'] }, at: { of: ['at'] }, unattended: { of: ['unattended'] },
  email_users: { of: ['email_users'], list: true }, whatsapp_users: { of: ['whatsapp_users'], list: true },
};

/** The one function that makes the form's value from the server's answer. */
export const shiftDeliveryForm = (c: ShiftDeliveryConfig): ShiftDeliveryForm => ({
  enabled: c.enabled, when: c.when, at: c.at, unattended: c.unattended, email_users: c.email_users, whatsapp_users: c.whatsapp_users,
});
