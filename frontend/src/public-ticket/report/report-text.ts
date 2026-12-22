/** MOCKUP-2820: the words of the sticker's report page. Hebrew and English in the mockup; Arabic and Russian are part of the work itself. */
import type { Lang } from '../strings';

const HE = {
  org: 'מגדל האלה', elevator: 'מעלית 2', gate: 'שער החניון', elevatorAt: 'בניין א׳, קומה 3', gateAt: 'כניסה מרחוב האלון',
  stuck: 'מישהו תקוע במעלית? לחצו על כפתור הפעמון בתוכה.', trapped: 'מישהו נפגע או נתקע? אל תחכו לדיווח.', call: 'חיוג למוקד',
  what: 'מה קרה?', no_come: 'לא מגיעה', between: 'נעצרת בין קומות', door: 'הדלת לא נסגרת', noise: 'רעש או רעידות', light: 'אין אור', other: 'משהו אחר',
  no_open: 'לא נפתח', no_close: 'לא נסגר', hit: 'נפגע מרכב', slow: 'נפתח לאט',
  details: 'פרטים (לא חובה)', detailsPh: 'למשל: נעצרה פעמיים היום', photo: 'צילום', photoOn: 'תמונה אחת צורפה', photoDrop: 'הסרה',
  phone: 'טלפון לעדכון (לא חובה)', phonePh: '050 000 0000', send: 'שליחת הדיווח', pick: 'בחרו מה קרה',
  knownTitle: 'כבר דיווחו על זה', knownBody: 'הדיווח הראשון הגיע היום ב־13:40 והצוות יודע.', me: 'גם אצלי', different: 'זו תקלה אחרת',
  sentTitle: 'תודה, הדיווח התקבל', sentBody: 'הצוות יבדוק אותו. השארתם טלפון? נעדכן בהודעה.', sentAgain: 'דיווח נוסף',
  manyTitle: 'הגיעו הרבה דיווחים מכאן', manyBody: 'אפשר לנסות שוב בעוד 20 דקות. דחוף? חייגו למוקד.',
  offTitle: 'המדבקה הזאת כבר לא פעילה', offBody: 'ייתכן שהוחלפה. חפשו מדבקה חדשה, או חייגו למוקד.',
} as const;
export type ReportKey = keyof typeof HE;
const EN: Record<ReportKey, string> = {
  org: 'Oak Tower', elevator: 'Elevator 2', gate: 'Parking gate', elevatorAt: 'Building A, floor 3', gateAt: 'Entrance from Alon Street',
  stuck: 'Someone stuck in the elevator? Press the bell button inside it.', trapped: 'Someone hurt or trapped? Do not wait for a report.', call: 'Call the desk',
  what: 'What happened?', no_come: 'It does not come', between: 'Stops between floors', door: 'Door does not close', noise: 'Noise or shaking', light: 'No light', other: 'Something else',
  no_open: 'Does not open', no_close: 'Does not close', hit: 'Hit by a car', slow: 'Opens slowly',
  details: 'Details (optional)', detailsPh: 'For example: stopped twice today', photo: 'Photo', photoOn: 'One photo attached', photoDrop: 'Remove',
  phone: 'Phone for updates (optional)', phonePh: '050 000 0000', send: 'Send report', pick: 'Choose what happened',
  knownTitle: 'This was already reported', knownBody: 'The first report came today at 13:40 and the team knows.', me: 'Same for me', different: 'It is a different fault',
  sentTitle: 'Thank you, we got it', sentBody: 'The team will check it. If you left a phone number, we will send you a message.', sentAgain: 'Another report',
  manyTitle: 'Many reports came from here', manyBody: 'You can try again in 20 minutes. Urgent? Call the desk.',
  offTitle: 'This sticker is no longer active', offBody: 'It may have been replaced. Look for a new sticker, or call the desk.',
};
export const rt = (lang: Lang, key: ReportKey): string => (lang === 'he' ? HE : EN)[key];
