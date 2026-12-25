import { tr } from '../i18n/msg/components';

/** LOST-EDITS-REST-2830: a switch in the words of an open form (edit-conflict-box.ts). */
export const yesNo = (on: boolean): string => (on ? tr('כן') : tr('לא'));
