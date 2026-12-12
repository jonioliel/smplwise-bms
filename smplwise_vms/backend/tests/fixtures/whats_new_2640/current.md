# Changelog — synthetic fixture (WHATS-NEW-2640), the bilingual form of 2.55 and later

## {NEWER} (pilot) - 2099-01-02 - a newer release the running image happens to carry

תקציר: גרסה חדשה יותר עם מסך חדש.

Summary: a newer release with a new screen.

### חדש - New
- מסך חדש: רשימת המצלמות מקובצת לפי קומה. - New screen: the camera list grouped by floor.

## {RUNNING} (pilot) - 2026-12-19 - recording proof, shift summary, a filled "What's new" card

תקציר: הוכחת הקלטה לכל מצלמה, סיכום משמרת, וכרטיס "מה חדש" שמתמלא מהערות הגרסה.

Summary: recording proof for every camera, a shift summary, and a "What's new" card filled from the release notes.

### חדש - New
- הוכחת הקלטה: בדיקה לילית לכל מצלמה - חורים בהקלטה וימים שנשמרו מול היעד (NMC-VIDEO-2632). - Recording proof: a nightly check per camera - gaps in the recording and the days kept against the target (NMC-VIDEO-2632).
- סיכום משמרת בהגדרות › בריאות: ספירות של **8 / 12 / 24 שעות** ב-`shift.summary` (ABC-1234). - Shift summary in Settings › Health: counts for **8 / 12 / 24 hours** in `shift.summary` (ABC-1234).
- חיבור WebRTC ל-Provision-ISR - MSE נשאר גיבוי, עם תיעוד ב-[המדריך](https://example.invalid/guide). - WebRTC for Provision-ISR - MSE stays the fallback, documented in [the guide](https://example.invalid/guide).
  The second line of the bullet continues here.

### שופר - Improved
- רק בעברית: שורה שנכתבה בלי תרגום.
- English only: a line written without a translation.
- [platform-restart] Bridge 0.11.0: restart the platform once after the update. / גשר 0.11.0: יש להפעיל מחדש את תשתית המערכת פעם אחת אחרי העדכון.

### תוקן - Fixed
- וידאו חי: חיבור שנפל מתחבר שוב לבד (CR-021 S4) - SHA-256 ו-UTF-8 נשארים. - Live video: a dropped connection reconnects by itself (CR-021 S4) - SHA-256 and UTF-8 stay.
- הגדרה "Wait for the answer" נקראת עכשיו נכון. - The setting "המתנה לתשובה" now reads correctly.

### שינוי בממשק השרת - API change
- `GET /api/v1/system/update/state`: `notes[]` carries the entries (WHATS-NEW-2640).

### התקנה - Install
- אין מיגרציה חדשה. - No new migration.

### פירוט באנגלית - Details (English)
- A long developer detail that the card leaves out.

## 1.0.0 (pilot) - 2026-01-01 - an older release

Summary: older.

### תוקן - Fixed
- ישן. - Old.
