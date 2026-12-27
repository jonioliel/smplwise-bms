/**
 * REPORT-STICKER-2820: the words of the sticker's report page in the public page's four languages. All four travel together: one small file
 * is faster on a weak network than a second trip for a language.
 *
 * ARABIC AND RUSSIAN: written by the developer, NOT yet checked by a native speaker (the page shows the "preliminary translation" line).
 */
import type { Lang } from '../langs';

const he = {
  danger: 'מישהו לכוד או נפגע? אל תחכו לדיווח. במעלית לחצו על כפתור הפעמון.',
  stuck: 'מישהו תקוע במעלית? לחצו על כפתור הפעמון בתוכה.', trapped: 'מישהו נפגע או נתקע? אל תחכו לדיווח.', call: 'חיוג למוקד',
  ask: 'יש עכשיו אדם בסכנה?', yes: 'כן', no: 'לא',
  what: 'מה קרה?', details: 'פרטים (לא חובה)', detailsPh: 'מתי זה קרה?', photo: 'צילום', photoWait: 'מכינים את התמונה…', photoOn: 'תמונה אחת צורפה', photoDrop: 'הסרה',
  phone: 'טלפון לעדכון (לא חובה)', phoneFor: 'להודעה אחת בלבד', send: 'שליחת הדיווח', sending: 'שולחים…', pick: 'בחרו מה קרה',
  knownTitle: 'כבר דיווחו על זה', knownBody: 'הדיווח הראשון הגיע {when} והצוות יודע.', today: 'היום ב־{t}', yesterday: 'אתמול ב־{t}', date: 'ב־{d} בשעה {t}',
  me: 'גם אצלי', different: 'זו תקלה אחרת',
  sentTitle: 'תודה, הדיווח התקבל', sentBody: 'הצוות יבדוק אותו.', sentPhone: 'נעדכן בהודעה.', noPhoto: 'התמונה לא נשמרה, אבל הדיווח כן.', sentAgain: 'דיווח נוסף',
  manyTitle: 'הגיעו הרבה דיווחים מכאן', manyBody: 'אפשר לנסות שוב בעוד {n} דקות.', manySoon: 'אפשר לנסות שוב בעוד דקה.', back: 'חזרה לדיווח',
  offTitle: 'המדבקה הזאת כבר לא פעילה', offBody: 'ייתכן שהוחלפה. חפשו מדבקה חדשה במקום.',
  loadTitle: 'אין חיבור', loadBody: 'בדקו את הקליטה ונסו שוב.', retry: 'ניסיון חוזר', loading: 'טוענים…',
  offline: 'הדיווח עוד לא נשלח, כי אין תשובה מהרשת. ננסה שוב לבד כל עוד הדף פתוח, ואפשר גם ללחוץ שוב.', failed: 'הדיווח לא נשלח. נסו שוב.',
  photoBig: 'התמונה גדולה מדי. צלמו שוב או שלחו בלי תמונה.', photoType: 'אי אפשר לפתוח את התמונה. צלמו שוב או שלחו בלי תמונה.', phoneBad: 'מספר הטלפון לא תקין. תקנו או מחקו אותו.',
  themeToDark: 'מעבר למצב כהה', themeToLight: 'מעבר למצב בהיר', prelim: 'תרגום ראשוני, בבדיקה',
  p_no_come: 'לא מגיעה', p_between: 'נעצרת בין קומות', p_door: 'הדלת לא נסגרת', p_noise: 'רעש או רעידות', p_light: 'אין אור', p_other: 'משהו אחר',
  p_no_open: 'לא נפתח', p_no_close: 'לא נסגר', p_slow: 'נפתח לאט', p_hit: 'נפגע מרכב', p_flicker: 'האור מהבהב', p_broken: 'שבור',
  p_no_power: 'אין חשמל', p_sparks: 'ניצוצות או ריח שרוף', p_leak: 'נזילת מים', p_no_water: 'אין מים', p_weak: 'זרם חלש', p_full: 'מלא',
  p_smell: 'ריח רע', p_dirty: 'מלוכלך', p_not_working: 'לא עובד', p_too_hot: 'חם מדי', p_too_cold: 'קר מדי', p_danger: 'מסוכן',
};
export type ReportKey = keyof typeof he;

const en: Record<ReportKey, string> = {
  danger: 'Someone trapped or hurt? Do not wait for a report. In an elevator, press the bell button.',
  stuck: 'Someone stuck in the elevator? Press the bell button inside it.', trapped: 'Someone hurt or trapped? Do not wait for a report.', call: 'Call the desk',
  ask: 'Is someone in danger right now?', yes: 'Yes', no: 'No',
  what: 'What happened?', details: 'Details (optional)', detailsPh: 'When did it happen?', photo: 'Photo', photoWait: 'Preparing the photo…', photoOn: 'One photo attached', photoDrop: 'Remove',
  phone: 'Phone for an update (optional)', phoneFor: 'For one message only', send: 'Send report', sending: 'Sending…', pick: 'Choose what happened',
  knownTitle: 'This was already reported', knownBody: 'The first report came {when} and the team knows.', today: 'today at {t}', yesterday: 'yesterday at {t}', date: 'on {d} at {t}',
  me: 'Same for me', different: 'It is a different fault',
  sentTitle: 'Thank you, we got it', sentBody: 'The team will check it.', sentPhone: 'We will send you a message.', noPhoto: 'The photo was not saved, but the report was.', sentAgain: 'Another report',
  manyTitle: 'Many reports came from here', manyBody: 'You can try again in {n} minutes.', manySoon: 'You can try again in a minute.', back: 'Back to the report',
  offTitle: 'This sticker is no longer active', offBody: 'It may have been replaced. Look for a new sticker nearby.',
  loadTitle: 'No connection', loadBody: 'Check your reception and try again.', retry: 'Try again', loading: 'Loading…',
  offline: 'Not sent yet: the network gives no answer. We keep trying while this page is open, and you can press again.', failed: 'The report was not sent. Try again.',
  photoBig: 'The photo is too large. Take another one or send without a photo.', photoType: 'The photo cannot be opened. Take another one or send without a photo.', phoneBad: 'This phone number is not valid. Correct it or delete it.',
  themeToDark: 'Switch to dark mode', themeToLight: 'Switch to light mode', prelim: 'Preliminary translation, under review',
  p_no_come: 'It does not come', p_between: 'Stops between floors', p_door: 'Door does not close', p_noise: 'Noise or shaking', p_light: 'No light', p_other: 'Something else',
  p_no_open: 'Does not open', p_no_close: 'Does not close', p_slow: 'Opens slowly', p_hit: 'Hit by a car', p_flicker: 'Light flickers', p_broken: 'Broken',
  p_no_power: 'No power', p_sparks: 'Sparks or a burning smell', p_leak: 'Water leak', p_no_water: 'No water', p_weak: 'Weak flow', p_full: 'Full',
  p_smell: 'Bad smell', p_dirty: 'Dirty', p_not_working: 'Does not work', p_too_hot: 'Too hot', p_too_cold: 'Too cold', p_danger: 'Dangerous',
};

const ar: Record<ReportKey, string> = {
  danger: 'هل يوجد شخص عالق أو مصاب؟ لا تنتظروا البلاغ. في المصعد اضغطوا على زر الجرس.',
  stuck: 'هل يوجد شخص عالق في المصعد؟ اضغطوا على زر الجرس بداخله.', trapped: 'هل أصيب أحد أو علق؟ لا تنتظروا البلاغ.', call: 'اتصال بالمركز',
  ask: 'هل يوجد شخص في خطر الآن؟', yes: 'نعم', no: 'لا',
  what: 'ماذا حدث؟', details: 'تفاصيل (اختياري)', detailsPh: 'متى حدث ذلك؟', photo: 'صورة', photoWait: 'جارٍ تجهيز الصورة…', photoOn: 'أُرفقت صورة واحدة', photoDrop: 'إزالة',
  phone: 'هاتف للتحديث (اختياري)', phoneFor: 'لرسالة واحدة فقط', send: 'إرسال البلاغ', sending: 'جارٍ الإرسال…', pick: 'اختاروا ماذا حدث',
  knownTitle: 'تم الإبلاغ عن هذا من قبل', knownBody: 'وصل البلاغ الأول {when} والفريق على علم.', today: 'اليوم الساعة {t}', yesterday: 'أمس الساعة {t}', date: 'في {d} الساعة {t}',
  me: 'عندي أيضًا', different: 'هذا عطل آخر',
  sentTitle: 'شكرًا، وصل البلاغ', sentBody: 'سيفحصه الفريق.', sentPhone: 'سنرسل لكم رسالة.', noPhoto: 'لم تُحفظ الصورة، لكن البلاغ حُفظ.', sentAgain: 'بلاغ آخر',
  manyTitle: 'وصلت بلاغات كثيرة من هنا', manyBody: 'يمكن المحاولة مجددًا بعد {n} دقيقة.', manySoon: 'يمكن المحاولة مجددًا بعد دقيقة.', back: 'العودة إلى البلاغ',
  offTitle: 'هذا الملصق لم يعد فعّالًا', offBody: 'ربما تم استبداله. ابحثوا عن ملصق جديد في المكان.',
  loadTitle: 'لا يوجد اتصال', loadBody: 'افحصوا الشبكة وحاولوا مجددًا.', retry: 'محاولة أخرى', loading: 'جارٍ التحميل…',
  offline: 'لم يُرسل البلاغ بعد، فلا جواب من الشبكة. سنواصل المحاولة ما دامت الصفحة مفتوحة، ويمكنكم الضغط مرة أخرى.', failed: 'لم يُرسل البلاغ. حاولوا مجددًا.',
  photoBig: 'الصورة كبيرة جدًا. التقطوا صورة أخرى أو أرسلوا بدون صورة.', photoType: 'لا يمكن فتح الصورة. التقطوا صورة أخرى أو أرسلوا بدون صورة.', phoneBad: 'رقم الهاتف غير صحيح. صححوه أو احذفوه.',
  themeToDark: 'التبديل إلى الوضع الداكن', themeToLight: 'التبديل إلى الوضع الفاتح', prelim: 'ترجمة أولية، قيد المراجعة',
  p_no_come: 'لا يصل', p_between: 'يتوقف بين الطوابق', p_door: 'الباب لا يُغلق', p_noise: 'ضجيج أو اهتزاز', p_light: 'لا توجد إضاءة', p_other: 'شيء آخر',
  p_no_open: 'لا يُفتح', p_no_close: 'لا يُغلق', p_slow: 'يُفتح ببطء', p_hit: 'صدمته سيارة', p_flicker: 'الضوء يومض', p_broken: 'مكسور',
  p_no_power: 'لا توجد كهرباء', p_sparks: 'شرر أو رائحة احتراق', p_leak: 'تسرّب مياه', p_no_water: 'لا توجد مياه', p_weak: 'تدفق ضعيف', p_full: 'ممتلئ',
  p_smell: 'رائحة كريهة', p_dirty: 'متسخ', p_not_working: 'لا يعمل', p_too_hot: 'حار جدًا', p_too_cold: 'بارد جدًا', p_danger: 'خطر',
};

const ru: Record<ReportKey, string> = {
  danger: 'Кто-то застрял или пострадал? Не ждите ответа на заявку. В лифте нажмите кнопку со звонком.',
  stuck: 'Кто-то застрял в лифте? Нажмите кнопку со звонком внутри.', trapped: 'Кто-то пострадал или застрял? Не ждите ответа на заявку.', call: 'Позвонить дежурному',
  ask: 'Кто-то сейчас в опасности?', yes: 'Да', no: 'Нет',
  what: 'Что случилось?', details: 'Подробности (необязательно)', detailsPh: 'Когда это случилось?', photo: 'Фото', photoWait: 'Готовим фото…', photoOn: 'Фото добавлено', photoDrop: 'Убрать',
  phone: 'Телефон для ответа (необязательно)', phoneFor: 'Только для одного сообщения', send: 'Отправить', sending: 'Отправляем…', pick: 'Выберите, что случилось',
  knownTitle: 'Об этом уже сообщили', knownBody: 'Первое сообщение пришло {when}, сотрудники знают.', today: 'сегодня в {t}', yesterday: 'вчера в {t}', date: '{d} в {t}',
  me: 'У меня то же самое', different: 'Это другая неисправность',
  sentTitle: 'Спасибо, сообщение получено', sentBody: 'Сотрудники проверят.', sentPhone: 'Мы пришлём вам сообщение.', noPhoto: 'Фото не сохранилось, но сообщение получено.', sentAgain: 'Сообщить ещё',
  manyTitle: 'Отсюда пришло много сообщений', manyBody: 'Попробуйте снова через {n} мин.', manySoon: 'Попробуйте снова через минуту.', back: 'Вернуться к сообщению',
  offTitle: 'Эта наклейка больше не действует', offBody: 'Возможно, её заменили. Поищите новую наклейку рядом.',
  loadTitle: 'Нет связи', loadBody: 'Проверьте сигнал и попробуйте снова.', retry: 'Попробовать снова', loading: 'Загрузка…',
  offline: 'Сообщение ещё не отправлено: сеть не отвечает. Пока страница открыта, мы пробуем снова. Можно нажать ещё раз.', failed: 'Сообщение не отправлено. Попробуйте снова.',
  photoBig: 'Фото слишком большое. Сделайте другое или отправьте без фото.', photoType: 'Не удалось открыть фото. Сделайте другое или отправьте без фото.', phoneBad: 'Неверный номер телефона. Исправьте или удалите его.',
  themeToDark: 'Тёмный режим', themeToLight: 'Светлый режим', prelim: 'Предварительный перевод, на проверке',
  p_no_come: 'Не приезжает', p_between: 'Останавливается между этажами', p_door: 'Дверь не закрывается', p_noise: 'Шум или тряска', p_light: 'Нет света', p_other: 'Другое',
  p_no_open: 'Не открывается', p_no_close: 'Не закрывается', p_slow: 'Открывается медленно', p_hit: 'Задела машина', p_flicker: 'Свет мигает', p_broken: 'Сломано',
  p_no_power: 'Нет электричества', p_sparks: 'Искры или запах гари', p_leak: 'Протечка воды', p_no_water: 'Нет воды', p_weak: 'Слабый напор', p_full: 'Переполнено',
  p_smell: 'Неприятный запах', p_dirty: 'Грязно', p_not_working: 'Не работает', p_too_hot: 'Слишком жарко', p_too_cold: 'Слишком холодно', p_danger: 'Опасно',
};

export const REPORT_TEXT: Readonly<Record<Lang, Readonly<Record<ReportKey, string>>>> = { he, en, ar, ru };

export function rt(lang: Lang, key: ReportKey, vars: Record<string, string | number> = {}): string {
  return REPORT_TEXT[lang][key].replace(/\{([a-z]+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
