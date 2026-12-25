import type { DeliveryAnswer, DeliveryEdit } from '../api/insights';
import type { EditFields } from '../components/shared-edit';

/** LOST-EDITS-REST-2830: the scheduled delivery's setup as a form that another manager may be saving too (components/shared-edit.ts). WhatsApp is not
 * a field of its own: it is on while somebody is chosen for it, and the server keeps that also after two lists were joined. */
export type DeliveryForm = Required<Omit<DeliveryEdit, 'whatsapp'>>;
export type DeliveryKey = keyof DeliveryForm;

export const DELIVERY_FIELDS: EditFields<DeliveryForm, DeliveryKey> = {
  dom: { of: ['dom'] }, at: { of: ['at'] }, lang: { of: ['lang'] }, email: { of: ['email'] }, attach_pdf: { of: ['attach_pdf'] }, attach_certificate: { of: ['attach_certificate'] },
  users: { of: ['users'], list: true }, email_users: { of: ['email_users'], list: true },
  viewing: { of: ['viewing'] }, viewing_users: { of: ['viewing_users'], list: true },
};

/** The one function that makes the form's value from the server's answer. A caller who may not open the viewing report gets nothing about it. */
export const deliveryForm = ({ config: c, viewing }: Pick<DeliveryAnswer, 'config' | 'viewing'>): DeliveryForm => ({
  dom: c.dom, at: c.at, lang: c.lang, email: c.email, attach_pdf: c.attach_pdf, attach_certificate: c.attach_certificate, users: c.users, email_users: c.email_users,
  viewing: viewing?.enabled ?? false, viewing_users: viewing?.users ?? [],
});
