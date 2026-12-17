# אפליקציית הדיירים לאנדרואיד - מדריך תפעול

Source: original

שורה: TENANTS-ANDROID-2690. עיצוב: `docs/changes/CR-TENANTS-2690.md` סעיפים 10.2-10.5, ו-`docs/security/TENANTS_RESIDENT_GATE.md` סעיף 9.
פירוט טכני באנגלית: `mobile/android-shell/README.md`, הסעיף "The residents' app". מצב השורה ובדיקת שלושת הטלפונים:
`docs/changes/TENANTS-ANDROID-2690.md`.

## 1. מה זה

| | |
|---|---|
| מזהה האפליקציה | `com.smplwise.resident` - קבוע לתמיד מרגע שיש טלפונים שהתקינו אותה |
| שם מתחת לסמל | "SmplWise Resident" (באנגלית גם בממשק בעברית, תשובת הבעלים ש61), או שם אחר בזמן הבנייה: `-PresidentAppName=...` |
| גרסה | `residentVersionCode` ו-`residentVersionName` בקובץ `mobile/android-shell/gradle.properties` |
| מפתח חתימה | מפתח חדש ונפרד של הבעלים. מפתח אפליקציית המפעיל לעולם לא חותם עליה |

האפליקציה נפתחת על אתר אחד בלבד - הכתובת שדף ההורדה של הבניין מסר לה - ולא מציגה שום דבר אחר. אין בה רשימת שרתים ואין בה
מסכי מפעיל. היא מתקינה את עצמה ליד אפליקציית המפעיל, בלי שום קשר ביניהן.

## 2. מפתח השחרור (פעם אחת, הבעלים בלבד)

1. יוצרים את המפתח במחשב של הבעלים, מחוץ לתיקיית המאגר:
   ```
   keytool -genkeypair -v -keystore resident-release.p12 -storetype PKCS12 -alias resident -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=SmplWise Residents, O=SmplWise"
   ```
   `keytool` נמצא בתיקיית `bin` של JDK 17. הסיסמה נשמרת במנהל הסיסמאות.
2. שומרים שני עותקים לא מקוונים (שני כונני USB נפרדים) של הקובץ ושל הסיסמה. אובדן המפתח = אי אפשר לעדכן אף טלפון;
   כל דייר יצטרך להסיר ולהתקין מחדש.
3. המפתח לעולם לא נכנס למאגר, ליומן בנייה, לתמונת התוסף או לשרת הבדיקות.

## 3. בניית גרסה לדיירים

ב-PowerShell, מתוך `mobile/android-shell`. משתני הסביבה של המפתח מוגדרים רק בחלון הזה ולא נשמרים:

```
$env:JAVA_HOME = "$env:LOCALAPPDATA\Programs\Temurin\jdk-17.0.20.1+1"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$env:RESIDENT_KEYSTORE_FILE = "D:\keys\resident-release.p12"
$env:RESIDENT_KEY_ALIAS = "resident"
$p = Read-Host "סיסמת המפתח" -AsSecureString
$env:RESIDENT_KEYSTORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p))
.\gradlew.bat --no-daemon testResidentDebugUnitTest assembleResidentRelease -PresidentVersionCode=2 -PresidentVersionName=1.0.1
Remove-Item Env:RESIDENT_*; Remove-Variable p
```

- הסיסמה מוקלדת בלי להופיע על המסך. השורה שאחרי הבנייה מוחקת את משתני המפתח. אחרי שמעתיקים את טביעת האצבע שהבנייה הדפיסה
  (סעיף 4), סוגרים את החלון.

- **בלי המפתח הבנייה נעצרת** בשלב `checkResidentReleaseKey`, עם הודעה מה חסר. הבדיקה חלה על כל סוג בנייה של אפליקציית
  הדיירים חוץ מ-debug. הבנייה גם מסרבת למפתח הבדיקות של ה-SDK (לפי טביעת האצבע שלו, גם אם שינו לו את השם) ולמפתח של
  אפליקציית המפעיל.
- **השחרור הראשון בלבד:** כל עוד אין טביעת אצבע ב-`gradle.properties`, הבנייה נעצרת. בשחרור הראשון מוסיפים לשורת הבנייה
  `-PresidentFirstRelease=true`. מיד אחריו רושמים את טביעת האצבע שהבנייה הדפיסה ב-`gradle.properties`, בשורה
  `residentCertSha256=` (סעיף 4). מאותו רגע הבנייה מקבלת רק את המפתח הזה, והדגל כבר לא משנה דבר.
- הבנייה מדפיסה את השורה `Residents' app release certificate SHA-256: ...` - זו טביעת האצבע של המפתח (סעיף 4).
- בכל גרסה חדשה מעלים את `residentVersionCode` במספר אחד לפחות: האפליקציה מתקינה רק גרסה עם מספר גבוה יותר.
- הקובץ החתום: `app\build\outputs\apk\resident\release\app-resident-release.apk`.
- בדיקה: `& "$env:ANDROID_HOME\build-tools\35.0.0\apksigner.bat" verify --verbose --print-certs <הקובץ>`. טביעת האצבע
  שמודפסת חייבת להיות זו שבסעיף 4 (כך נתפסת גם חתימה שהוחלפה מחוץ לבנייה, למשל דרך "Generate signed APK" של Android Studio).
- בדיקת ההרשאות של הקובץ הבנוי: `& "$env:ANDROID_HOME\build-tools\35.0.0\aapt.exe" dump permissions <הקובץ>`. מותר רק:
  `INTERNET`, `ACCESS_NETWORK_STATE`, `REQUEST_INSTALL_PACKAGES` וההרשאה הפנימית של האפליקציה עצמה
  (`com.smplwise.resident.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`). אסור: טביעת אצבע או ביומטריה (`USE_BIOMETRIC`,
  `USE_FINGERPRINT`), מיקרופון, מצלמה, מיקום, אנשי קשר.

## 4. טביעת האצבע של המפתח

**עדיין אין מפתח שחרור, ולכן אין טביעת אצבע.** בשחרור הראשון:

1. רושמים כאן את טביעת האצבע (SHA-256 של התעודה, 64 תווים) שהבנייה הדפיסה, כדי שמנהל אתר יוכל להשוות, וגם ב-`gradle.properties`
   בשורה `residentCertSha256=` (ערך ציבורי; מאותו רגע הבנייה מסרבת לכל מפתח אחר).
2. מכניסים את אותה טביעת אצבע לקוד השרת: `RESIDENT_CERT_SHA256` בקובץ
   `smplwise_vms/backend/smplwise/services/tenants/app_release.py`. **בלי טביעת האצבע הזו השרת לא מציע שום קובץ להורדה**
   (החלטה של 15.12): דף ההורדה ובדיקת העדכון באפליקציה יראו שאין גרסה.

| שדה | ערך |
|---|---|
| טביעת אצבע (SHA-256) | טרם נוצר מפתח |
| נוצר בתאריך | - |

## 5. העלאת הקובץ לאתר

השרת מציע את הקובץ מתוך תיקיית ההורדות של התוסף (`smplwise_vms/downloads`, בתמונה: `/app/downloads`), ליד קובץ תיאור:

- `SmplWiseResident.apk` - הקובץ החתום (שם קבוע);
- `SmplWiseResident.apk.json` - בדיוק השדות האלה:
  ```
  {"applicationId": "com.smplwise.resident", "versionCode": 2, "versionName": "1.0.1",
   "sha256": "<SHA-256 של הקובץ, אותיות קטנות>", "signing": "release", "certSha256": "<טביעת האצבע מסעיף 4>"}
  ```
  את `sha256` מקבלים מ-`(Get-FileHash SmplWiseResident.apk -Algorithm SHA256).Hash.ToLower()`.

השרת בודק בכל קריאה שהקובץ והתיאור תואמים (מזהה, מספר גרסה, SHA-256, חתימת שחרור, טביעת האצבע) ולא מציע שום דבר אם
משהו לא תואם. שני הקבצים לא נכנסים ל-Git.

## 6. עדכון עצמי

אחרי כל כניסה האפליקציה שואלת את האתר אם יש גרסה חדשה. כשיש, דף הבית מציג כרטיס "עדכון". האפליקציה מורידה את הקובץ רק
מאותו אתר, ומעבירה אותו למתקין של המערכת רק אם הגודל, ה-SHA-256, מזהה האפליקציה, מספר הגרסה (גבוה יותר) ותעודת החתימה
תואמים כולם. הדייר מאשר כל התקנה; אין עדכון שקט. בפעם הראשונה הטלפון מבקש לאשר לאפליקציה "התקנת אפליקציות לא מוכרות".

## 7. בדיקה באמולטור (למפתחים)

לאפליקציית הדיירים יש אמולטור משלה במחשב העבודה: **`resident-test-api33`** (אנדרואיד 13, נוצר ב-16.12 מתמונת המערכת שכבר
הייתה מותקנת). **אין בו נעילת מסך, ואסור להגדיר בו נעילה**: עם נעילה האמולטור נשאר נעול אחרי הפעלה, ואי אפשר לפתוח בו את
האפליקציה. האמולטור הישן `arx_shell_smoke` נעול בקוד שלא נרשם, ומשמש רק לבדיקת הנעילה של אפליקציית המפעיל. האפליקציה
בגרסת הבדיקה מתחברת לשער מדומה במחשב דרך `adb reverse` (רק 127.0.0.1). הפרטים ב-`mobile/android-shell/README.md`.

## 8. אימות מפתחים של Google

מ-2027 Google תדרוש שכל אפליקציה שמותקנת מחוץ לחנות תהיה רשומה על שם מפתח מאומת (חשבון ארגון, עם מזהה האפליקציה וטביעת
האצבע של המפתח). זו פעולה של הבעלים; פרטים ולוחות זמנים בבדיקה הפרטית מ-15.12.
