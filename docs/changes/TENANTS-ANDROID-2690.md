# TENANTS-ANDROID-2690 - the residents' Android app: flavor, credential storage, single origin, self-update checks, signing (phase 1A, wave 4)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-ANDROID-2690`, from `pilot/TENANTS-LINK-2690` (`2357b9f7f`), with `pilot/TENANTS-GATE-2690` (`843427bf1`, the security review fixes) and `pilot/TENANTS-PAGE-2690` (`d9aa345f0`, then `0260d13ea`; the residents' page and its bridge contract) merged in; `pilot/TENANTS-LINK-2690` had no newer commit at the last fetch (2026-12-16 01:20) |
| Design | `docs/changes/CR-TENANTS-2690.md` 10.2-10.5; `docs/security/TENANTS_RESIDENT_GATE.md` 5.1, 5.3, section 9, T7, T9, T16; owner decisions 15.12 (no data inside the APK; without the owner's key fingerprint the server offers no package) |
| Migration | none |
| Status | **Built on the PC: JVM tests 54 / 54 and 91 / 91, repository test 14 / 14, both debug packages built, the residents' release build refused without the key. The three-phone install check is NOT_RUN (the owner runs it).** |
| Next step | 1. the lead registers the row and reviews; 2. merge after the LINK fixes (the "no fingerprint = no package" rule and the removal of the old gate-link replace route are LINK's; this row relies on neither); 3. the owner creates the residents' release key (`docs/operations/RESIDENT_APP_HE.md` section 2); 4. **the first release puts the owner's key fingerprint into `app_release.RESIDENT_CERT_SHA256`** and into the operations guide; 5. the owner runs the three-phone check below |

## What changed

### Two apps from one project (`mobile/android-shell`)

- `app/build.gradle.kts`: product flavors in the dimension `audience`.
  - `operator` = SmplWise Arx, unchanged: `com.smplwise.arx.app`, its version properties, its key (`keystore.properties` or
    `ARX_KEYSTORE_*`). Task names now carry the flavor (`testOperatorDebugUnitTest`, `assembleOperatorRelease`) and the package lands
    in `app/build/outputs/apk/operator/...`; no script depended on the old names (README and the Hebrew shell guide updated).
  - `resident` = the residents' app: `com.smplwise.resident`, `residentVersionCode` / `residentVersionName`, the name under the icon
    from `residentAppName` (empty = the neutral "הבניין שלי" / "My Building" of the resources, decision Q13).
  - The release build type sets **no** signing config: each flavor brings its own key, so the operator key can never sign the
    residents' app. The residents' key comes only from `RESIDENT_KEYSTORE_FILE`, `RESIDENT_KEYSTORE_PASSWORD`, `RESIDENT_KEY_ALIAS`,
    `RESIDENT_KEY_PASSWORD`; scheme v2 + v3.
  - `checkResidentReleaseKey` runs before every residents' release build: without the key the build stops; it also refuses the SDK
    debug key and the operator app's certificate, and prints the release certificate's SHA-256.
- Source sets: the operator app's activities, stores, bridge, resources and tests moved unchanged from `src/main` and `src/test` to
  `src/operator` and `src/testOperator` (`SiteForget` and `ServersGesture` moved unchanged from `ShellPolicies.kt` to
  `OperatorPolicies.kt`). `src/main` keeps only what both apps share: `ServerUrls`, `ShellPolicies`, `WebPolicy`, the network security
  and backup configuration and a manifest without activities. `tools/make_icons.py` writes to `src/operator/res`.

### The residents' app (`app/src/resident`, package `com.smplwise.resident`)

- `ResidentActivity` - one screen, one WebView, one site.
  - The site comes only from the download page's hand-off (`smplwise-resident://open` with the extras `site` and `building`,
    `frontend/src/resident/download-page.ts`) and is kept. A hand-off to another site asks first, then drops the credential, the device
    key, the old site's storage and cookies. Opened without a site: a panel tells the resident to open the management's link again.
  - Navigation (`ResidentOrigin`): only `https://<site>/<gate prefix>/...` in the app; another https page, mailto: and tel: to the
    phone's apps on a tap (one per second); everything else blocked. Every request of the page and of service workers outside the gate
    gets an empty 403 (data: and blob: of the origin allowed). A main document outside the gate (a POST form, history) is stopped.
  - WebView hardening as in the operator shell: no file or content access, mixed content never, Safe Browsing, no third-party cookies,
    no geolocation, camera, microphone, file chooser, downloads or popups, no page dialogs, certificate errors never passed, debugging
    only in debug builds, a renderer crash rebuilds the WebView at most once in 30 s.
  - Error panel in Hebrew and English (offline, not found, timeout, certificate, server, other) with "try again".
- `BridgeProtocol` - the page's one object `window.ArxResidentApp` (the contract of `frontend/src/resident/bridge.ts`: `version`,
  `verify`, `session`, `forget`, `update`, `installUpdate`, synchronous, JSON text). No `addJavascriptInterface`: a document-start
  script, injected only into the gate's origin and only into the top frame of the gate's path, defines the frozen, non-configurable
  object; its calls come back through the WebView's prompt channel tagged with a random per-WebView token (128 bits) and are accepted
  only from a frame on the gate's path, for the closed method list, with well-formed arguments.
- `ResidentBridge` + `GateProtocol` - the app pairs (`POST pair/verify` with `device.kind = android`, its public key and version) and
  exchanges (`POST session`, ES256 over `arx-gate-exchange-v1\n<device>\n<ts>\n<sha256(credential)>`) itself, stores the rotated
  credential, and gives the page only the device id and state, then only the short session. A refusal reaches the page with its code and
  only the numbers it shows (attempts left, waiting time, limit). `device_ended` / `credential_invalid` drop what the app holds; a
  "success" without a well-formed answer is not passed on and keeps the old credential.
- `HardwareKeys` - the device key: a non-exportable P-256 key in the Android Keystore (StrongBox when the phone has one, otherwise the
  trusted environment); a new one after sign-out. The vault key: AES-256-GCM in the Keystore.
- `CredentialVault` - the credential at rest, sealed (version, IV, ciphertext + tag) in one slot of the app's private preferences; a
  value that no longer opens is dropped; the newest value also stays in memory (the gate rotates at every exchange). App data is
  excluded from cloud backup and device transfer (shared rules).
- `UpdateCheck` + `Updater` + `InstallReceiver` - after each exchange the app asks `GET /api/app/update` (the answer is kept for the
  page's `update()`, which the page reads once when it starts) and reports its version once per run (`POST /api/app/seen`).
  `installUpdate()` downloads the offered file from the same gate only (`/<prefix>/app/file/<ticket>`, no redirect, at most the offered
  size), and hands it to a PackageInstaller session only when size, SHA-256, application id, version code (the offered one, higher than
  the installed one) and the signer certificate(s) all match. The resident confirms every install (no silent updates).
- `GateHttp` - the app's own gate calls: only the four routes, no cookies, no redirects, timeouts, capped answers, nothing logged.
- `MiniJson` - a strict JSON reader / writer (pure Kotlin, so every rule runs in JVM tests).
- Manifest: `REQUEST_INSTALL_PACKAGES` only (plus the shared INTERNET / network state); one exported activity (launcher + the
  hand-off scheme), the install receiver not exported. Own adaptive icon (a building, its own colour), own theme and strings (he / en).

### The experiment and the documents

- `tools/signing_block_hint.py` - the "building inside the package" experiment (below).
- `docs/operations/RESIDENT_APP_HE.md` - the owner's guide: the key, a release build, the fingerprint table, the sidecar.
- `mobile/android-shell/README.md`, `docs/operations/ARX_ANDROID_SHELL_HE.md` - the flavors and the new task names.

## The building hand-off experiment (CR 10.3)

**Result: the signature survives; not adopted.** Run on 2026-12-16 on this branch's debug package of the residents' app
(`assembleResidentDebug`, SDK debug key, scheme v2 only - AGP's debug default; the release configuration adds v3, which ignores
unknown pairs the same way but was not tried because no release key exists).

| Step | Result |
|---|---|
| Signing block of the built package | pairs `0x7109871a` (v2 signature) and `0x42726577` (padding) |
| `tools/signing_block_hint.py` adds pair `0x53574831` with `https://<site>/<prefix>#<building link>` (invented values) | 6,022,815 -> 6,022,890 bytes; zip entries before the block, the v2 pair and the central directory byte-identical; the value reads back |
| `apksigner verify --verbose --print-certs` (build-tools 35.0.0), original and hinted | both `Verifies`, `Verified using v2 scheme: true`, the same single signer |
| The server's own package reader (`app_release.signer_certificates`) | reads the signer certificate of both |
| SHA-256 of the file | **different** for the hinted copy (as for every building) |

Why it is not adopted:

1. Every building would get a different file, so a different SHA-256 - but the sidecar, the server's offer and the app's own update
   check all pin one hash per version (CR 10.4, T16). Per-building files would need a per-building sidecar and offer, and a shared
   download could no longer be compared with the published hash.
2. The owner's decision of 15.12: no data inside the package.
3. The value is readable by anyone with the file and not covered by the signature: a hint, never a trust anchor; the hand-off already
   carries the same information, and the link-again path covers an app opened without it.
4. Not tried on a phone (Play Protect's view of a modified block is unknown) and no written commitment that future verifiers ignore
   unknown pairs.

The app does not read any such pair; it works only from the hand-off (and asks for the link again when opened without one). The tool
stays in `tools/` as the record of the experiment.

## Decisions taken in this row (for review)

1. **The bridge goes through the prompt channel, not `addJavascriptInterface`.** The page's contract is synchronous; a JavaScript
   interface would expose a Java object to every frame of the page, while the injected script is limited to the gate's origin, the top
   frame and the gate's path, and the token is checked on every call. If WebView lacks the document-start feature (very old WebView),
   the app shows "update Android System WebView" instead of a page without its bridge.
2. **No app lock in phase 1A.** CR 10.2 lists the app lock among the shell's reusable parts; the operator's lock is tied to its server
   list and settings screen, and the residents' app has neither. The gate's session is short and the credential never reaches the page.
   Question 2 in the report proposes an opt-in lock later.
3. **Every update is confirmed by the resident.** The sideload check suggested silent updates where Android allows them; CR 10.4 asks
   for the checks, not for silence, and a confirmed install is the safer first step. No `UPDATE_PACKAGES_WITHOUT_USER_ACTION`.
4. **The update offer shown by the page is the one fetched after the previous exchange** (kept in the app's preferences), because the
   page reads `update()` once when it starts.
5. **The experiment is not adopted** (see above): the app works without it, from the hand-off.

## Tests

Red first (the tests were written before the code, against stubs that return wrong values):

| Suite | Red run | Green run |
|---|---|---|
| JVM unit tests of the residents' app (`src/testResident`, 7 classes; direct JVM run with the Kotlin compiler and JUnit of the Gradle cache) | 54 tests: **47 failed**, 7 passed (tests that expect a refusal pass against stubs that refuse everything) | **54 / 54 passed** |
| Repository test `smplwise_vms/backend/tests/test_tenants_android_2690.py` | **9 failed**, 4 passed (the source-set move was done before the test was written), 1 skipped (the page was not merged yet) | **14 / 14 passed** (the bridge test now compares with the merged `bridge.ts`) |

Gradle (run once, through the PC's heavy-job queue, offline, no key variables in the environment):
`testOperatorDebugUnitTest testResidentDebugUnitTest assembleOperatorDebug assembleResidentDebug assembleResidentRelease`

| Task | Result |
|---|---|
| `testOperatorDebugUnitTest` | **91 / 91 passed** (the same 91 tests as before the move) |
| `testResidentDebugUnitTest` | **54 / 54 passed** |
| `assembleOperatorDebug` | built (`app-operator-debug.apk`) |
| `assembleResidentDebug` | built (`app-resident-debug.apk`, `com.smplwise.resident`) |
| `assembleResidentRelease` | **stopped at `checkResidentReleaseKey`** with the message that the owner's key is required - the expected result |

Before Gradle, a compile check of the shared and the residents' Android classes against `android.jar` and the AndroidX jars of the
Gradle cache passed (77 classes, no error). Built packages are not committed (`.gitignore`); the experiment's copies stayed outside the
repository.

## NOT_RUN

- **The three-phone install check** (below) - the owner runs it; it stays NOT_RUN until then.
- A release build signed with the owner's key - the key does not exist yet; only the refusal without a key was run.
- A build of both flavors on the test server (runner) - this row built on the PC only, as instructed.
- Any run on a phone or an emulator (no phone connection in this row): pairing, the exchange, the WebView rules, the update install,
  StrongBox / trusted-environment key generation are covered by JVM tests of the pure logic only.
- The experiment on a phone (only `apksigner` verification of the hinted package was run).

## Owner actions

1. Create the residents' release key once and keep two offline copies (`docs/operations/RESIDENT_APP_HE.md` section 2). Never in the
   repository; the operator app's key is never used for it.
2. **At the first release, insert the owner's key fingerprint** (the SHA-256 the build prints) into
   `smplwise_vms/backend/smplwise/services/tenants/app_release.py` `RESIDENT_CERT_SHA256` and into the guide's fingerprint table.
   Without it the server offers no package at all (decision 15.12).
3. Google developer verification for `com.smplwise.resident` before the 2027 enforcement (private sideload check of 15.12).
4. The three-phone check below.

## בדיקה ידנית: התקנה על שלושה טלפונים (הבעלים)

**מצב: NOT_RUN.** הבדיקה נעשית אחרי השחרור הראשון החתום במפתח של הבעלים (גרסת בדיקה חתומה במפתח הבדיקות לא תוצע להורדה).

**מה צריך:** שלושה טלפוני אנדרואיד - אחד עם Android 14, אחד עם Android 15, ואחד עם Android 16 (רצוי יצרנים שונים, למשל Samsung
ו-Xiaomi ו-Pixel). בכל טלפון: מספר טלפון שרשום בכרטיס של דירה באתר הבדיקה, ווטסאפ פעיל. על אחד הטלפונים מותקנת גם אפליקציית
המפעיל (SmplWise Arx).

**בכל אחד משלושת הטלפונים:**

1. פותחים את הקישור של הבניין שההנהלה שלחה בוואטסאפ, בכרום.
2. לוחצים "הורדה". כרום עשוי להזהיר שהקובץ עלול להזיק - מאשרים הורדה.
3. פותחים את הקובץ. הטלפון מבקש לאשר "התקנת אפליקציות לא מוכרות" לכרום - מאשרים, וחוזרים.
4. מתקינים. אם מופיעה הודעה של Play Protect ("מומלץ לסרוק את האפליקציה" או "שליחה לבדיקה") - רושמים מה הופיע, ובוחרים
   "התקנה בכל זאת" או "סריקה" (מה שמוצע).
5. חוזרים לדף ההורדה ולוחצים "פתיחת האפליקציה". **מצופה:** האפליקציה נפתחת על דף הדיירים של הבניין, בלי שורת כתובת.
6. מכניסים את מספר הטלפון, מקבלים קוד בוואטסאפ ומקלידים אותו. **מצופה:** נכנסים לדף הבית של הדייר.
7. סוגרים את האפליקציה לגמרי ופותחים מהסמל. **מצופה:** נכנסים ישר, בלי קוד חדש.
8. בטלפון שבו מותקנת גם אפליקציית המפעיל: **מצופה** ששתי האפליקציות מופיעות זו לצד זו, עם סמלים ושמות שונים, ושכל אחת
   נפתחת על שלה.
9. בתוך האפליקציה לוחצים על קישור חיצוני אם יש (למשל טלפון של ההנהלה). **מצופה:** נפתח החייגן או הדפדפן, לא בתוך האפליקציה.
10. מוחקים את האפליקציה ומתקינים שוב מאותו קישור, אבל הפעם פותחים מהסמל במקום מ"פתיחת האפליקציה". **מצופה:** מסך שמבקש
    לפתוח שוב את הקישור של הבניין. פותחים את הקישור מוואטסאפ ולוחצים "פתיחת האפליקציה" - האפליקציה נפתחת על הבניין.

**בדיקת עדכון (בטלפון אחד מספיק):**

11. מעלים לאתר גרסה עם מספר גרסה גבוה יותר (`docs/operations/RESIDENT_APP_HE.md` סעיף 5), ופותחים את האפליקציה מחדש פעמיים
    (בפעם הראשונה היא בודקת, בשנייה הכרטיס מוצג).
12. בדף הבית מופיע כרטיס "עדכון". לוחצים. בפעם הראשונה הטלפון מבקש לאשר לאפליקציה "התקנת אפליקציות לא מוכרות" - מאשרים
    ולוחצים שוב על העדכון. **מצופה:** מסך ההתקנה של המערכת, ואחרי האישור האפליקציה נפתחת בגרסה החדשה, בלי קוד חדש.
13. (לא חובה) בדיקת סירוב: מעלים קובץ שתיאורו לא תואם (למשל SHA-256 שגוי). **מצופה:** האתר לא מציע עדכון בכלל.

**מה לרשום לכל טלפון:** דגם, גרסת Android, אילו הודעות אזהרה הופיעו בשלבים 2-4 ובאיזה נוסח, ואם כל שלב "מצופה" התקיים
(כן / לא + צילום מסך כשלא). את התוצאות מעבירים לראש הצוות; הוא רושם אותן כאן ומעדכן את מצב הבדיקה.

## For the lead (registry; this row does not edit `management/*.json`)

- `TENANTS-ANDROID-2690`: status `REVIEW` (built; tests below), commit = the head of this branch, evidence = this note,
  `smplwise_vms/backend/tests/test_tenants_android_2690.py`, `mobile/android-shell/app/src/testResident/`,
  `mobile/android-shell/app/src/testOperator/`.
- `AT-TENANTS-ANDROID-2690-1`: the automated part (JVM tests of both flavors, the repository test, the Gradle build of both debug
  packages and the refused residents' release build) passed on the PC, see "Tests"; the three-phone check and the runner build are
  NOT_RUN. Suggested status: `NOT_RUN` until the owner's phone check, with the automated evidence attached.
- Deliverable "build of both flavors on the test server": NOT_RUN in this row (PC only).
- No migration; no change to `management/*.json` from this row.
