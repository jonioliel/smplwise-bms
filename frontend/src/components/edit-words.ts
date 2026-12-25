import { tr } from '../i18n/msg/components';

/** LOST-EDITS-REST-2830: a switch in the words of an open form (edit-conflict-box.ts). */
export const yesNo = (on: boolean): string => (on ? tr('כן') : tr('לא'));
/** LOST-EDITS-REST-B-2830: a row that is not in the list any more, or not yet; and the order of a list. */
export const noRow = (): string => tr('לא ברשימה');
export const orderWord = (): string => tr('הסדר');
